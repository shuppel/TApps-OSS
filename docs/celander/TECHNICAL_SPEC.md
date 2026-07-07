# Celander - Technical Specification

**Version:** 1.0  
**Last Updated:** February 4, 2026  
**Status:** Pre-Development

---

## Architecture Overview

Celander uses a **hybrid local-first + edge compute** architecture:

- **Primary user data:** localStorage (local-first, offline-capable)
- **Coordination layer:** Cloudflare Workers + R2 (SMS/email farming, NLP parsing)
- **Multiplayer sync:** R2 shared namespaces per circle (family, groups)
- **Auth:** TACo JWT system (existing)

**Design Principle:** One user has the app, everyone else participates via SMS/email without installing anything.

---

## System Components

```
┌─────────────────────────────────────────────────────────────────┐
│                     Client (SolidJS App)                        │
│                                                                 │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐          │
│  │  Calendar    │  │   Circles    │  │  Farm Out    │          │
│  │    Store     │  │    Store     │  │    Store     │          │
│  └──────┬───────┘  └──────┬───────┘  └──────┬───────┘          │
│         │                 │                 │                  │
│         └─────────────────┴─────────────────┘                  │
│                           ▼                                     │
│                   localStorage                                  │
│                   (Primary Storage)                             │
└─────────────────────────┬───────────────────────────────────────┘
                          │
                          ▼
┌─────────────────────────────────────────────────────────────────┐
│                   Cloudflare Workers API                        │
│                                                                 │
│  /api/celander/events       - CRUD operations                  │
│  /api/celander/farm-out     - Send SMS/email prompts           │
│  /api/celander/webhook/sms  - Receive SMS responses (Twilio)   │
│  /api/celander/webhook/email - Receive email responses (Resend)│
│  /api/celander/parse        - NLP response parsing             │
│  /api/celander/sync         - Multiplayer sync (R2)            │
└─────────────────────────┬───────────────────────────────────────┘
                          │
          ┌───────────────┼───────────────┐
          ▼               ▼               ▼
    ┌──────────┐    ┌──────────┐    ┌──────────┐
    │    R2    │    │  Twilio  │    │  Resend  │
    │ (Storage)│    │  (SMS)   │    │ (Email)  │
    └──────────┘    └──────────┘    └──────────┘
          │
          ▼
    ┌──────────────────────────────────────┐
    │  Anthropic Claude API (NLP Parsing)  │
    └──────────────────────────────────────┘
```

---

## Data Model

### Core Entities

#### 1. User (Primary App Owner)

```typescript
interface User {
  id: string; // UUID
  email: string;
  phone?: string; // Optional, for SMS identity
  displayName: string;
  avatar?: string;
  createdAt: Date;

  // Settings
  timezone: string; // e.g., "America/New_York"
  defaultCalendarView: 'day' | 'week' | 'month';

  // Subscription
  subscription?: 'free' | 'celander_sync' | 'taco_club';
}
```

**Storage:**

- Auth DB (D1): User account metadata
- localStorage: `celander_user_profile`

---

#### 2. Participant (May Not Have Celander Account)

```typescript
interface Participant {
  id: string; // UUID
  name: string;
  email?: string;
  phone?: string; // Hashed for privacy

  // Account Status
  hasCelanderAccount: boolean;
  userId?: string; // If they signed up

  // Added By
  addedBy: string; // User ID who added them
  addedAt: Date;

  // Contact Preferences
  preferredContactMethod: 'sms' | 'email' | 'either';

  // Trust & Permissions
  trustTier: 'family' | 'friends' | 'acquaintances';
  canFarmOut: boolean; // Can they create events for this circle?
  canSeeFullSchedule: boolean; // Or just free/busy?
}
```

**Storage:**

- localStorage: `celander_participants`
- R2 (shared): `/celander/{user_id}/participants.json`

---

#### 3. Circle (Family, Friends, Groups)

```typescript
interface Circle {
  id: string; // UUID
  name: string; // "Family", "Rugby Friends", etc.
  emoji?: string; // "👨‍👩‍👧‍👦", "🏉", etc.

  // Members
  members: string[]; // Participant IDs
  ownerId: string; // User who created circle

  // Trust Tier (applies to all members)
  defaultTrustTier: 'family' | 'friends' | 'acquaintances';

  // Settings
  allowFarmOut: boolean;
  allowDelegation: boolean;

  // Metadata
  createdAt: Date;
  updatedAt: Date;
}
```

**Storage:**

- localStorage: `celander_circles`
- R2 (shared): `/celander/{user_id}/circles/{circle_id}.json`

---

#### 4. Event (Core Calendar Entity)

```typescript
interface Event {
  id: string; // UUID
  title: string;
  description?: string;

  // Time
  start: Date;
  end: Date;
  allDay: boolean;
  timezone: string;

  // Recurrence (optional)
  recurring?: {
    frequency: 'daily' | 'weekly' | 'monthly';
    interval: number; // e.g., every 2 weeks
    until?: Date; // End date
    daysOfWeek?: number[]; // 0=Sun, 6=Sat
  };

  // Ownership
  ownerId: string; // User or Participant ID
  createdBy: string; // User ID who created it

  // Participants
  participants: string[]; // Participant IDs
  circleId?: string; // If part of a circle

  // Type
  type: 'personal' | 'family' | 'circle' | 'dependency';

  // Dependency Logic (for auto-generated events)
  parentEventId?: string; // If this is a dependency event
  dependencyRule?: {
    condition: string; // "spouse_out"
    affectedParticipants: string[]; // ["kid1", "kid2"]
  };

  // Farm Out Tracking
  farmedOut: boolean;
  farmOutRequestId?: string; // Link to FarmOutRequest

  // RSVP
  rsvps: RSVP[];

  // Metadata
  createdAt: Date;
  updatedAt: Date;
  deletedAt?: Date; // Soft delete
}

interface RSVP {
  participantId: string;
  status: 'accepted' | 'declined' | 'tentative' | 'pending';
  respondedAt?: Date;
  note?: string; // "Can't make it, have work meeting"
}
```

**Storage:**

- localStorage: `celander_events`
- R2 (personal): `/celander/{user_id}/personal/events.json`
- R2 (family): `/celander/{user_id}/family/events.json`
- R2 (circle): `/celander/{user_id}/circles/{circle_id}/events.json`

---

#### 5. FarmOutRequest (Coordination Log)

```typescript
interface FarmOutRequest {
  id: string; // UUID

  // Sender
  userId: string; // Who sent it
  circleId?: string; // If sent to a circle

  // Message
  message: string; // "Any plans for next 2 weeks?"
  prompt: string; // "Reply with your schedule"

  // Recipients
  recipients: FarmOutRecipient[];

  // Delivery
  sentVia: 'sms' | 'email' | 'both';
  sentAt: Date;

  // Responses
  responses: FarmOutResponse[];

  // Status
  status: 'pending' | 'partial' | 'complete' | 'expired';
  expiresAt?: Date; // Auto-expire after 7 days

  // Metadata
  createdAt: Date;
  updatedAt: Date;
}

interface FarmOutRecipient {
  participantId: string;
  contactMethod: 'sms' | 'email';
  contactValue: string; // Phone or email (hashed)
  delivered: boolean;
  deliveredAt?: Date;
  responded: boolean;
  respondedAt?: Date;
}

interface FarmOutResponse {
  participantId: string;
  rawText: string; // "Feb 14 dinner 7pm, Feb 18 book club"

  // Parsed Events
  parsedEvents: ParsedEvent[];
  confidence: number; // 0.0 - 1.0 (NLP confidence)
  needsReview: boolean; // Low confidence = manual review

  // Processing
  processedAt: Date;
  status: 'pending' | 'processed' | 'needs_review' | 'rejected';
}

interface ParsedEvent {
  title: string;
  start: Date;
  end?: Date;
  allDay: boolean;
  confidence: number;
  rawText: string; // Original text snippet
}
```

**Storage:**

- R2: `/celander/{user_id}/farm-out-requests/{request_id}.json`
- Retention: 90 days, then deleted

---

#### 6. DependencyRule (Auto-Generated Events)

```typescript
interface DependencyRule {
  id: string; // UUID
  userId: string;
  circleId?: string; // If rule applies to specific circle

  // Rule Definition
  name: string; // "Spouse Out = I Have Kids"
  description: string;

  // Trigger
  trigger: {
    condition: 'participant_has_event' | 'participant_unavailable';
    participantId: string; // e.g., spouse
    eventTypes?: string[]; // Optional: only trigger for certain event types
  };

  // Effect
  effect: {
    action: 'create_event' | 'block_time' | 'notify';
    assignTo: string; // Participant ID (e.g., self)
    participants: string[]; // e.g., [kid1, kid2]
    title: string; // e.g., "Kids (Spouse Out)"
    type: 'dependency';
  };

  // Status
  enabled: boolean;
  createdAt: Date;
  updatedAt: Date;
}
```

**Storage:**

- localStorage: `celander_dependency_rules`
- R2 (backup): `/celander/{user_id}/dependency_rules.json`

---

#### 7. Conflict (Schedule Overlap Detection)

```typescript
interface Conflict {
  id: string; // UUID
  userId: string;

  // Conflicting Events
  events: string[]; // Event IDs

  // Conflict Details
  type: 'overlap' | 'double_booking' | 'dependency_violation';
  severity: 'warning' | 'error';

  // Resolution
  status: 'pending' | 'resolved' | 'ignored';
  resolution?: {
    action: 'keep_both' | 'delete_one' | 'reschedule';
    eventId?: string; // If deleted or rescheduled
    resolvedBy: string; // User ID
    resolvedAt: Date;
  };

  // Metadata
  detectedAt: Date;
  updatedAt: Date;
}
```

**Storage:**

- R2: `/celander/{user_id}/conflicts/{conflict_id}.json`
- Retention: 30 days after resolution

---

## API Endpoints

### Authentication

All endpoints require JWT auth (existing TACo system).

**Headers:**

```http
Authorization: Bearer <jwt_token>
Content-Type: application/json
```

---

### 1. Events API

#### `POST /api/celander/events`

Create a new event.

**Request:**

```json
{
  "title": "Rugby Practice",
  "start": "2026-02-10T18:00:00Z",
  "end": "2026-02-10T20:00:00Z",
  "type": "circle",
  "circleId": "circle-uuid",
  "participants": ["participant-uuid-1", "participant-uuid-2"],
  "recurring": {
    "frequency": "weekly",
    "interval": 1,
    "daysOfWeek": [4] // Thursday
  }
}
```

**Response:**

```json
{
  "success": true,
  "event": {
    "id": "event-uuid",
    "title": "Rugby Practice",
    "start": "2026-02-10T18:00:00Z",
    "end": "2026-02-10T20:00:00Z",
    "ownerId": "user-uuid",
    "createdAt": "2026-02-04T10:00:00Z"
  }
}
```

---

#### `GET /api/celander/events`

Fetch user's events (with optional filters).

**Query Params:**

- `start` (ISO date): Filter events after this date
- `end` (ISO date): Filter events before this date
- `circleId` (UUID): Filter by circle
- `type` (string): Filter by event type

**Response:**

```json
{
  "success": true,
  "events": [
    {
      "id": "event-uuid",
      "title": "Rugby Practice",
      "start": "2026-02-10T18:00:00Z",
      "end": "2026-02-10T20:00:00Z"
    }
  ]
}
```

---

#### `PATCH /api/celander/events/:eventId`

Update an event (only owner can edit).

**Request:**

```json
{
  "title": "Rugby Practice (Cancelled)",
  "start": "2026-02-11T18:00:00Z"
}
```

**Response:**

```json
{
  "success": true,
  "event": {
    /* updated event */
  }
}
```

---

#### `DELETE /api/celander/events/:eventId`

Soft delete an event.

**Response:**

```json
{
  "success": true,
  "deletedAt": "2026-02-04T10:30:00Z"
}
```

---

### 2. Farm Out API

#### `POST /api/celander/farm-out`

Send SMS/email prompt to participants.

**Request:**

```json
{
  "circleId": "family-uuid",
  "message": "Any plans for Feb 10-24?",
  "recipients": ["participant-uuid-1", "participant-uuid-2"],
  "via": "sms", // or "email" or "both"
  "expiresAt": "2026-02-17T00:00:00Z" // Optional
}
```

**Response:**

```json
{
  "success": true,
  "farmOutRequestId": "request-uuid",
  "sentTo": [
    {
      "participantId": "participant-uuid-1",
      "contactMethod": "sms",
      "delivered": true
    }
  ]
}
```

---

#### `GET /api/celander/farm-out/:requestId`

Check status of farm-out request.

**Response:**

```json
{
  "success": true,
  "farmOutRequest": {
    "id": "request-uuid",
    "message": "Any plans for Feb 10-24?",
    "sentAt": "2026-02-04T10:00:00Z",
    "status": "partial", // 2/3 responded
    "responses": [
      {
        "participantId": "participant-uuid-1",
        "rawText": "Feb 14 dinner 7pm",
        "parsedEvents": [
          {
            "title": "Dinner",
            "start": "2026-02-14T19:00:00Z",
            "confidence": 0.95
          }
        ]
      }
    ]
  }
}
```

---

### 3. Webhook Endpoints (Inbound SMS/Email)

#### `POST /api/celander/webhook/sms`

Twilio webhook for incoming SMS responses.

**Request (from Twilio):**

```json
{
  "From": "+15550100",
  "Body": "Feb 14 dinner 7pm, Feb 18 book club",
  "MessageSid": "twilio-message-id"
}
```

**Processing:**

1. Identify participant by phone number
2. Find associated FarmOutRequest
3. Parse response text using Claude API
4. Create ParsedEvent objects
5. Queue events for user review (if confidence < 70%)

**Response (to Twilio):**

```xml
<?xml version="1.0" encoding="UTF-8"?>
<Response>
  <Message>Got it! Added to calendar. Check your email for invite.</Message>
</Response>
```

---

#### `POST /api/celander/webhook/email`

Resend webhook for incoming email responses.

**Request (from Resend):**

```json
{
  "from": "spouse@example.com",
  "subject": "Re: Any plans?",
  "text": "Feb 14 dinner with Lisa 7-10pm\nFeb 18 book club 6:30pm",
  "html": "<p>Feb 14 dinner with Lisa 7-10pm</p>..."
}
```

**Processing:**

1. Identify participant by email
2. Find associated FarmOutRequest
3. Parse email body using Claude API
4. Create ParsedEvent objects
5. Queue events for user review

**Response (to Resend):**

```json
{
  "success": true,
  "message": "Response processed"
}
```

---

### 4. NLP Parsing API

#### `POST /api/celander/parse`

Parse natural language text into structured events.

**Request:**

```json
{
  "text": "Feb 14 dinner 7pm, Feb 18 book club 6:30pm",
  "context": {
    "timezone": "America/New_York",
    "currentDate": "2026-02-04"
  }
}
```

**Response:**

```json
{
  "success": true,
  "parsedEvents": [
    {
      "title": "Dinner",
      "start": "2026-02-14T19:00:00-05:00",
      "end": "2026-02-14T21:00:00-05:00", // Inferred 2-hour duration
      "allDay": false,
      "confidence": 0.95,
      "rawText": "Feb 14 dinner 7pm"
    },
    {
      "title": "Book Club",
      "start": "2026-02-18T18:30:00-05:00",
      "end": "2026-02-18T20:30:00-05:00", // Inferred
      "allDay": false,
      "confidence": 0.88,
      "rawText": "Feb 18 book club 6:30pm"
    }
  ]
}
```

**NLP Pipeline (Claude API):**

```typescript
const prompt = `
Extract calendar events from this text:
"${text}"

Context:
- Current date: ${context.currentDate}
- Timezone: ${context.timezone}

Return JSON array with:
- title (string)
- start (ISO 8601 datetime)
- end (ISO 8601 datetime, infer if not specified)
- allDay (boolean)
- confidence (0.0-1.0)

Examples:
"Thursday 3pm dentist" → { title: "Dentist", start: "2026-02-06T15:00:00-05:00", end: "2026-02-06T16:00:00-05:00", confidence: 0.95 }
"Dinner Friday 6-9" → { title: "Dinner", start: "2026-02-07T18:00:00-05:00", end: "2026-02-07T21:00:00-05:00", confidence: 0.92 }

If text doesn't contain events, return empty array.
`;

const response = await anthropic.messages.create({
  model: 'claude-3-5-sonnet-20241022',
  max_tokens: 1024,
  messages: [{ role: 'user', content: prompt }],
});
```

---

### 5. Sync API (Multiplayer)

#### `POST /api/celander/sync/push`

Push local changes to R2 (for multiplayer circles).

**Request:**

```json
{
  "circleId": "family-uuid",
  "events": [{ "id": "event-uuid", "title": "Updated Title", "updatedAt": "2026-02-04T10:00:00Z" }],
  "version": 42 // Local version number
}
```

**Response:**

```json
{
  "success": true,
  "newVersion": 43,
  "conflicts": [] // Empty if no conflicts
}
```

**Conflict Response:**

```json
{
  "success": false,
  "error": "CONFLICT",
  "conflicts": [
    {
      "eventId": "event-uuid",
      "localVersion": {
        /* local event */
      },
      "remoteVersion": {
        /* remote event */
      }
    }
  ]
}
```

---

#### `GET /api/celander/sync/pull`

Pull remote changes from R2.

**Query Params:**

- `circleId` (UUID): Circle to sync
- `since` (ISO date): Only fetch changes after this timestamp

**Response:**

```json
{
  "success": true,
  "events": [{ "id": "event-uuid", "title": "New Event", "createdAt": "2026-02-04T10:00:00Z" }],
  "version": 43
}
```

---

## Storage Strategy

### localStorage (Primary Storage)

**Keys:**

```typescript
const STORAGE_KEYS = {
  USER_PROFILE: 'celander_user_profile',
  EVENTS: 'celander_events',
  CIRCLES: 'celander_circles',
  PARTICIPANTS: 'celander_participants',
  DEPENDENCY_RULES: 'celander_dependency_rules',
  FARM_OUT_QUEUE: 'celander_farm_out_queue', // Offline queue
  SYNC_VERSION: 'celander_sync_version', // Version tracking
};
```

**Schema Validation:**
All localStorage reads/writes use Zod schemas for type safety:

```typescript
import { z } from 'zod';
import { EventSchema, CircleSchema } from '@/schemas/celander.schema';

// Read with validation
const events = z
  .array(EventSchema)
  .parse(JSON.parse(localStorage.getItem(STORAGE_KEYS.EVENTS) || '[]'));

// Write with validation
localStorage.setItem(STORAGE_KEYS.EVENTS, JSON.stringify(events.map((e) => EventSchema.parse(e))));
```

---

### R2 Storage (Multiplayer Sync)

**Bucket Structure:**

```
celander-data/
  {user_id}/
    personal/
      events.json           # Personal events (backup)
      dependency_rules.json # Backup

    family/
      events.json           # Family circle events (shared)
      meta.json             # Version, last modified, etc.

    circles/
      {circle_id}/
        events.json         # Circle-specific events
        participants.json   # Circle members
        meta.json

    farm-out-requests/
      {request_id}.json     # Farm-out request logs (90-day retention)

    conflicts/
      {conflict_id}.json    # Conflict logs (30-day retention)
```

**Sharding Strategy:**

- Personal events = local-first (R2 backup only)
- Family/circle events = R2 as source of truth
- Each circle gets own namespace (avoids conflicts)

---

### Sync Version Tracking

**Version Model:**

```typescript
interface SyncVersion {
  circleId: string;
  localVersion: number; // Incremented on each local change
  remoteVersion: number; // Server version
  lastSyncedAt: Date;
  status: 'synced' | 'pending' | 'conflict';
}
```

**Conflict Resolution:**

1. **Local wins:** User manually chooses "Keep My Changes"
2. **Remote wins:** User manually chooses "Use Server Version"
3. **No auto-merge:** Too risky for calendar events (unlike text documents)

---

## NLP Response Parsing (Claude API)

### Parsing Pipeline

**Step 1: Pre-Processing**

```typescript
function preprocessText(text: string): string {
  // Normalize whitespace
  text = text.replace(/\s+/g, ' ').trim();

  // Expand common abbreviations
  text = text.replace(/\bThurs?\b/gi, 'Thursday');
  text = text.replace(/\bFri?\b/gi, 'Friday');
  text = text.replace(/\bSat?\b/gi, 'Saturday');

  // Remove filler words
  text = text.replace(/\b(um|uh|like|you know)\b/gi, '');

  return text;
}
```

**Step 2: Claude API Call**

```typescript
async function parseWithClaude(
  text: string,
  context: { timezone: string; currentDate: string }
): Promise<ParsedEvent[]> {
  const prompt = `
Extract calendar events from this text:
"${text}"

Context:
- Current date: ${context.currentDate}
- Timezone: ${context.timezone}

Instructions:
1. Extract all events mentioned
2. Infer missing details (end time, duration)
3. Return JSON array with structure:
   {
     "title": string,
     "start": ISO 8601 datetime,
     "end": ISO 8601 datetime,
     "allDay": boolean,
     "confidence": 0.0-1.0,
     "rawText": string (snippet from original text)
   }

Examples:
"Thursday 3pm dentist" → { title: "Dentist", start: "2026-02-06T15:00:00-05:00", end: "2026-02-06T16:00:00-05:00", confidence: 0.95, rawText: "Thursday 3pm dentist" }
"Dinner Friday 6-9" → { title: "Dinner", start: "2026-02-07T18:00:00-05:00", end: "2026-02-07T21:00:00-05:00", confidence: 0.92, rawText: "Dinner Friday 6-9" }
"Book club next Tuesday" → { title: "Book Club", start: "2026-02-11T19:00:00-05:00", end: "2026-02-11T21:00:00-05:00", confidence: 0.80, rawText: "Book club next Tuesday" }

If no events found, return empty array: []
`;

  const response = await anthropic.messages.create({
    model: 'claude-3-5-sonnet-20241022',
    max_tokens: 2048,
    messages: [{ role: 'user', content: prompt }],
    temperature: 0.3, // Lower temperature for more consistent parsing
  });

  const parsedEvents = JSON.parse(response.content[0].text);
  return parsedEvents;
}
```

**Step 3: Confidence Thresholding**

```typescript
function filterByConfidence(
  events: ParsedEvent[],
  threshold = 0.7
): {
  highConfidence: ParsedEvent[];
  needsReview: ParsedEvent[];
} {
  return {
    highConfidence: events.filter((e) => e.confidence >= threshold),
    needsReview: events.filter((e) => e.confidence < threshold),
  };
}
```

**Step 4: Event Creation**

```typescript
async function createEventsFromParsed(
  parsedEvents: ParsedEvent[],
  ownerId: string,
  farmOutRequestId: string
): Promise<Event[]> {
  const { highConfidence, needsReview } = filterByConfidence(parsedEvents);

  // Auto-create high-confidence events
  const created = await Promise.all(
    highConfidence.map((parsed) =>
      createEvent({
        title: parsed.title,
        start: new Date(parsed.start),
        end: new Date(parsed.end),
        ownerId,
        farmedOut: true,
        farmOutRequestId,
        type: 'personal',
      })
    )
  );

  // Queue low-confidence events for manual review
  if (needsReview.length > 0) {
    await queueForReview(needsReview, farmOutRequestId);
  }

  return created;
}
```

---

## Dependency Logic (Auto-Generated Events)

### Rule Engine

**Example Rule: "Spouse Out = I Have Kids"**

```typescript
interface DependencyRule {
  id: 'spouse-out-kids';
  name: 'Spouse Out = I Have Kids';
  trigger: {
    condition: 'participant_has_event';
    participantId: 'spouse-uuid';
  };
  effect: {
    action: 'create_event';
    assignTo: 'user-uuid'; // Self
    participants: ['kid1-uuid', 'kid2-uuid'];
    title: 'Kids (Spouse Out)';
    type: 'dependency';
  };
}
```

**Rule Execution:**

```typescript
async function applyDependencyRules(newEvent: Event, rules: DependencyRule[]): Promise<Event[]> {
  const dependencyEvents: Event[] = [];

  for (const rule of rules) {
    // Check if rule applies
    if (rule.trigger.participantId === newEvent.ownerId) {
      // Create dependency event
      const depEvent: Event = {
        id: generateUUID(),
        title: rule.effect.title,
        start: newEvent.start,
        end: newEvent.end,
        ownerId: rule.effect.assignTo,
        participants: rule.effect.participants,
        type: 'dependency',
        parentEventId: newEvent.id,
        dependencyRule: {
          condition: 'spouse_out',
          affectedParticipants: rule.effect.participants,
        },
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      dependencyEvents.push(depEvent);
    }
  }

  return dependencyEvents;
}
```

**Cascade Updates:**

```typescript
// If parent event is deleted, delete dependency events
async function deleteEventWithDependencies(eventId: string): Promise<void> {
  const event = await getEvent(eventId);

  // Find dependent events
  const dependencies = await getEvents({ parentEventId: eventId });

  // Soft delete all
  await Promise.all([
    softDeleteEvent(eventId),
    ...dependencies.map((dep) => softDeleteEvent(dep.id)),
  ]);
}

// If parent event is rescheduled, update dependency events
async function rescheduleEventWithDependencies(
  eventId: string,
  newStart: Date,
  newEnd: Date
): Promise<void> {
  const dependencies = await getEvents({ parentEventId: eventId });

  await Promise.all(
    dependencies.map((dep) => updateEvent(dep.id, { start: newStart, end: newEnd }))
  );
}
```

---

## Conflict Detection

### Conflict Types

#### 1. Time Overlap (Same User)

```typescript
async function detectOverlaps(newEvent: Event, existingEvents: Event[]): Promise<Conflict[]> {
  const conflicts: Conflict[] = [];

  for (const existing of existingEvents) {
    // Check if events overlap
    if (
      newEvent.start < existing.end &&
      newEvent.end > existing.start &&
      newEvent.ownerId === existing.ownerId
    ) {
      conflicts.push({
        id: generateUUID(),
        userId: newEvent.ownerId,
        events: [newEvent.id, existing.id],
        type: 'overlap',
        severity: 'warning',
        status: 'pending',
        detectedAt: new Date(),
      });
    }
  }

  return conflicts;
}
```

#### 2. Dependency Violation

```typescript
// Example: Both parents have events at same time (no one to watch kids)
async function detectDependencyViolations(newEvent: Event): Promise<Conflict[]> {
  const conflicts: Conflict[] = [];

  // Get family circle
  const family = await getCircle(newEvent.circleId);

  // Check if both parents have events at same time
  const parentEvents = await getEvents({
    circleId: family.id,
    start: newEvent.start,
    end: newEvent.end,
    ownerId: { $in: [parent1Id, parent2Id] },
  });

  if (parentEvents.length >= 2) {
    conflicts.push({
      id: generateUUID(),
      userId: newEvent.ownerId,
      events: parentEvents.map((e) => e.id),
      type: 'dependency_violation',
      severity: 'error',
      status: 'pending',
      detectedAt: new Date(),
    });
  }

  return conflicts;
}
```

---

## Calendar Invite Generation

### iCal Format (.ics)

```typescript
function generateICalInvite(event: Event, participant: Participant): string {
  const ical = `BEGIN:VCALENDAR
VERSION:2.0
PRODID:-//Celander//EN
CALSCALE:GREGORIAN
METHOD:REQUEST
BEGIN:VEVENT
UID:${event.id}@celander.app
DTSTAMP:${formatICalDate(new Date())}
DTSTART:${formatICalDate(event.start)}
DTEND:${formatICalDate(event.end)}
SUMMARY:${event.title}
DESCRIPTION:${event.description || ''}
ORGANIZER;CN=${event.createdBy}:mailto:${event.createdByEmail}
ATTENDEE;CN=${participant.name};RSVP=TRUE:mailto:${participant.email}
STATUS:CONFIRMED
SEQUENCE:0
END:VEVENT
END:VCALENDAR`;

  return ical;
}

function formatICalDate(date: Date): string {
  return date.toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';
}
```

### Email Delivery (Resend)

```typescript
async function sendCalendarInvite(event: Event, participant: Participant): Promise<void> {
  const icalContent = generateICalInvite(event, participant);

  await resend.emails.send({
    from: 'Celander <calendar@celander.app>',
    to: participant.email!,
    subject: `Calendar Invite: ${event.title}`,
    html: `
      <h2>${event.title}</h2>
      <p><strong>When:</strong> ${formatEventTime(event)}</p>
      <p><strong>Who:</strong> ${event.participants.map((p) => p.name).join(', ')}</p>
      <p>Click the button below to add this event to your calendar.</p>
      <a href="data:text/calendar;base64,${btoa(icalContent)}" download="${event.id}.ics">
        Add to Calendar
      </a>
    `,
    attachments: [
      {
        filename: 'invite.ics',
        content: icalContent,
        contentType: 'text/calendar; method=REQUEST',
      },
    ],
  });
}
```

### SMS Delivery (Google Calendar Link)

```typescript
async function sendCalendarInviteSMS(event: Event, participant: Participant): Promise<void> {
  const gcalUrl = generateGoogleCalendarLink(event);

  await twilio.messages.create({
    from: '+1234567890', // Celander phone number
    to: participant.phone!,
    body: `📅 ${event.title}\n📍 ${formatEventTime(event)}\nAdd to calendar: ${gcalUrl}`,
  });
}

function generateGoogleCalendarLink(event: Event): string {
  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: event.title,
    dates: `${formatGCalDate(event.start)}/${formatGCalDate(event.end)}`,
    details: event.description || '',
  });

  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

function formatGCalDate(date: Date): string {
  return date.toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';
}
```

---

## Frontend Implementation (SolidJS)

### Store Structure

```typescript
// stores/calendar.store.ts
import { createStore } from 'solid-js/store';
import type { Event, Circle, Participant } from '@/schemas/celander.schema';

interface CalendarState {
  events: Event[];
  circles: Circle[];
  participants: Participant[];
  selectedDate: Date;
  viewMode: 'day' | 'week' | 'month';
  loading: boolean;
  error: string | null;
}

export const [calendarState, setCalendarState] = createStore<CalendarState>({
  events: [],
  circles: [],
  participants: [],
  selectedDate: new Date(),
  viewMode: 'day',
  loading: false,
  error: null,
});

// Load from localStorage on init
export function loadCalendarData(): void {
  const events = JSON.parse(localStorage.getItem('celander_events') || '[]');
  const circles = JSON.parse(localStorage.getItem('celander_circles') || '[]');
  const participants = JSON.parse(localStorage.getItem('celander_participants') || '[]');

  setCalendarState({ events, circles, participants });
}

// Save to localStorage on change
export function saveCalendarData(): void {
  localStorage.setItem('celander_events', JSON.stringify(calendarState.events));
  localStorage.setItem('celander_circles', JSON.stringify(calendarState.circles));
  localStorage.setItem('celander_participants', JSON.stringify(calendarState.participants));
}
```

---

### Today View Component

```tsx
// views/TodayView.tsx
import { For, Show } from 'solid-js';
import { calendarState } from '../stores/calendar.store';
import { EventCard } from '../molecules/EventCard';
import { FreeTimeBlock } from '../molecules/FreeTimeBlock';

export function TodayView() {
  const todayEvents = () =>
    calendarState.events.filter((e) => isSameDay(e.start, calendarState.selectedDate));

  const freeTimeBlocks = () => calculateFreeTime(todayEvents());

  return (
    <div style={styles.container}>
      <h1 style={styles.date}>{formatDate(calendarState.selectedDate)}</h1>

      <div style={styles.timeline}>
        <For each={freeTimeBlocks()}>{(block) => <FreeTimeBlock block={block} />}</For>

        <For each={todayEvents()}>{(event) => <EventCard event={event} />}</For>
      </div>

      <Show when={todayEvents().length === 0}>
        <div style={styles.empty}>No events today. Enjoy your free time!</div>
      </Show>
    </div>
  );
}
```

---

## Security Considerations

### 1. Phone Number Hashing

```typescript
import crypto from 'crypto';

function hashPhone(phone: string): string {
  return crypto.createHash('sha256').update(phone).digest('hex');
}

// Store only hashed phone numbers in DB
const participant = {
  id: 'uuid',
  name: 'John Doe',
  phone: hashPhone('+15550100'), // Never store raw phone
  email: 'john@example.com',
};
```

### 2. Email Reply-To Aliases (Resend)

```typescript
// Use Resend's reply-to aliasing to protect user emails
await resend.emails.send({
  from: 'Celander <calendar@celander.app>',
  to: participant.email,
  replyTo: `reply-${farmOutRequestId}@celander.app`, // Alias
  subject: 'Any plans?',
  html: '...',
});

// Webhook receives reply to alias, maps back to participant
```

### 3. SMS Cost Limits

```typescript
// Rate limiting per user
const SMS_LIMITS = {
  free: 10, // 10 SMS per month
  celander_sync: 100,
  taco_club: 500,
};

async function checkSMSLimit(userId: string): Promise<boolean> {
  const user = await getUser(userId);
  const usage = await getSMSUsage(userId, currentMonth);

  return usage < SMS_LIMITS[user.subscription];
}
```

### 4. JWT Validation

```typescript
// All API endpoints validate JWT
async function authMiddleware(request: Request, env: Env): Promise<User> {
  const authHeader = request.headers.get('Authorization');
  if (!authHeader) throw new Error('Unauthorized');

  const token = authHeader.replace('Bearer ', '');
  const payload = await verifyJWT(token, env.JWT_SECRET);

  return await getUser(payload.userId);
}
```

---

## Cost Estimates (V1 Scale: 1,000 Users)

### Infrastructure

- **Cloudflare Workers:** Free tier (100k requests/day)
- **R2 Storage:** $0.015/GB/month (~10GB = $0.15/month)
- **D1 Database:** Free tier (5M rows, sufficient for auth)

### SMS (Twilio)

- **Cost per SMS:** $0.01
- **Monthly usage:** 1,000 users × 10 SMS avg = 10,000 SMS
- **Monthly cost:** $100

### Email (Resend)

- **Cost per email:** $0.001 (after free tier)
- **Monthly usage:** 1,000 users × 50 emails avg = 50,000 emails
- **Monthly cost:** $50

### NLP (Anthropic Claude)

- **Cost per request:** ~$0.01 (Sonnet 3.5)
- **Monthly usage:** 10,000 farm-out responses parsed
- **Monthly cost:** $100

**Total Monthly Cost (1,000 Users):** ~$250

---

## Deployment

### Environment Variables

```bash
# .dev.vars (local)
TACO_ENV=development
JWT_SECRET=<dev-secret>
ANTHROPIC_API_KEY=<key>
TWILIO_ACCOUNT_SID=<sid>
TWILIO_AUTH_TOKEN=<token>
TWILIO_PHONE_NUMBER=<number>
RESEND_API_KEY=<key>

# Production (Cloudflare Secrets)
wrangler secret put JWT_SECRET_PROD
wrangler secret put ANTHROPIC_API_KEY
wrangler secret put TWILIO_ACCOUNT_SID
wrangler secret put TWILIO_AUTH_TOKEN
wrangler secret put RESEND_API_KEY
```

### Wrangler Config

```toml
# wrangler.toml
name = "celander-api"
main = "functions/api/celander/index.ts"
compatibility_date = "2024-01-01"

[[r2_buckets]]
binding = "CELANDER_DATA"
bucket_name = "celander-data"
preview_bucket_name = "celander-data-preview"

[[d1_databases]]
binding = "AUTH_DB"
database_name = "taco-auth"
database_id = "<db-id>"

[vars]
TACO_ENV = "production"
```

---

## Open Questions / Future Decisions

### 1. Calendar Import Strategy (Google/Apple)

- **Option A:** OAuth + Calendar API (complex, requires OAuth flow)
- **Option B:** .ics import/export only (simpler, one-time sync)
- **Decision:** Start with .ics export, add OAuth sync in V2

### 2. Push Notifications (Mobile)

- **Option A:** Web Push API (desktop/mobile web)
- **Option B:** Native mobile app (React Native, more reliable)
- **Decision:** Web Push for V1, native app if traction

### 3. Real-Time Sync (WebSocket vs Polling)

- **Option A:** Cloudflare Durable Objects + WebSocket (real-time)
- **Option B:** Polling every 60s (simpler, lower cost)
- **Decision:** Polling for V1, Durable Objects if needed

### 4. AI Feature Expansion

- **Option A:** "Smart Suggestions" (AI suggests best time for events)
- **Option B:** "Auto-Scheduling" (AI fills your calendar optimally)
- **Decision:** V2 feature, focus on farm-out parsing for V1

---

## Next Steps

1. ✅ PRD complete
2. ✅ Technical spec complete
3. **TODO:** Design mockups (Today view, farm-out dialog, circle management)
4. **TODO:** Prototype NLP parsing (Claude API experiments)
5. **TODO:** Build MVP (Phase 1 features from PRD)

---

**Document Owner:** Erikk Shupp  
**Reviewers:** TACo Engineering Team  
**Status:** Ready for Development
