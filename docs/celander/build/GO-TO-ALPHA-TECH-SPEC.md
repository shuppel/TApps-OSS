# Celandar Alpha - Technical Specification

**Status:** In Development  
**Target:** Production Alpha  
**Last Updated:** 2025-01-XX

---

## 1. Executive Summary

Celandar is a unified calendar app combining:

- **Business:** Calendly-style booking links with precise time blocking
- **Personal:** Partiful-style open invites and friend groups
- **Family:** Skylight-style shared family calendar

### Current State

✅ Frontend complete (all views, forms, modals)  
✅ Schema finalized  
✅ Type-safe implementation  
⏳ Backend workers needed  
⏳ D1 database needed  
⏳ Resend/Twilio integration needed

---

## 2. What's Built

### 2.1 Frontend (100% Complete)

#### Components

| Component                    | Location                                   | Purpose                            |
| ---------------------------- | ------------------------------------------ | ---------------------------------- |
| `DashboardView`              | `views/DashboardView.tsx`                  | Main container with view switching |
| `BusinessView`               | `views/DashboardView.tsx`                  | Calendly-style booking management  |
| `PersonalView`               | `views/DashboardView.tsx`                  | Partiful-style open invites        |
| `FamilyView`                 | `views/DashboardView.tsx`                  | Skylight-style family calendar     |
| `PublicBookingPage`          | `views/PublicBookingPage.tsx`              | Public `/b/{slug}` booking flow    |
| `BusinessAvailabilityEditor` | `molecules/BusinessAvailabilityEditor.tsx` | Time-blocking UI                   |
| `AddBookingLinkModal`        | `molecules/AddBookingLinkModal.tsx`        | Create booking link form           |
| `AddOpenInviteModal`         | `molecules/AddOpenInviteModal.tsx`         | Create open invite form            |
| `AddFamilyMemberModal`       | `molecules/AddFamilyMemberModal.tsx`       | Add family member                  |
| `AddFamilyEventModal`        | `molecules/AddFamilyEventModal.tsx`        | Create family event                |

#### State Management

- **Store:** `store.ts` - SolidJS store with localStorage persistence
- **Storage Key:** `celandar_v2`
- **Data Structure:** Clean slate (no dummy data), user builds from scratch

#### Schema (Zod)

```typescript
// Key schemas in celander.schema.ts
UserProfile; // Username, availability, stats
BookingLink; // Slug, duration, buffer, color
BusinessMeeting; // Client info, time, status
FriendGroup; // Name, emoji, members
OpenInvite; // Title, slot, maxGuests, attendees
FamilySchedule; // Members, events, shareCode
FamilyEvent; // Title, date, recurrence, attendees
BusinessAvailability; // Mon-Sun with time ranges
```

### 2.2 Routes

| Route                | Component           | Access        |
| -------------------- | ------------------- | ------------- |
| `/celander`          | `CelanderApp`       | Auth required |
| `/celander/business` | `CelanderApp`       | Auth required |
| `/celander/personal` | `CelanderApp`       | Auth required |
| `/celander/family`   | `CelanderApp`       | Auth required |
| `/b/:slug`           | `PublicBookingPage` | Public        |

### 2.3 Premium Features (Gated)

| Feature           | Gate              | Free Limit      |
| ----------------- | ----------------- | --------------- |
| Booking Links     | `celandar_extras` | 1 link          |
| Public Booking    | `celandar_extras` | Email form only |
| SMS Notifications | `celandar_extras` | Disabled        |
| Custom Branding   | `celandar_extras` | Disabled        |
| Analytics         | `celandar_extras` | Disabled        |

---

## 3. What's Left To Build

### 3.1 Backend Infrastructure

#### Cloudflare D1 Database

**Tables Required:**

```sql
-- Booking links (for premium sync)
CREATE TABLE celandar_booking_links (
  id TEXT PRIMARY KEY,
  owner_id TEXT NOT NULL,
  slug TEXT UNIQUE NOT NULL,
  title TEXT NOT NULL,
  description TEXT,
  duration INTEGER NOT NULL,
  buffer_minutes INTEGER DEFAULT 0,
  max_advance_days INTEGER DEFAULT 30,
  min_advance_hours INTEGER DEFAULT 1,
  color TEXT DEFAULT '#3B82F6',
  is_enabled BOOLEAN DEFAULT 1,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- Bookings (public + owner)
CREATE TABLE celandar_bookings (
  id TEXT PRIMARY KEY,
  link_id TEXT NOT NULL,
  owner_id TEXT NOT NULL,
  day TEXT NOT NULL,
  start_time TEXT NOT NULL,
  end_time TEXT NOT NULL,
  client_name TEXT NOT NULL,
  client_email TEXT NOT NULL,
  client_phone TEXT,
  notes TEXT,
  status TEXT DEFAULT 'pending',
  reminder_sent BOOLEAN DEFAULT 0,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (link_id) REFERENCES celandar_booking_links(id)
);

-- Availability sync (for public booking)
CREATE TABLE celandar_availability (
  owner_id TEXT PRIMARY KEY,
  business_json TEXT, -- JSON of BusinessAvailability
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- Family schedules (for sync)
CREATE TABLE celandar_family_schedules (
  id TEXT PRIMARY KEY,
  owner_id TEXT NOT NULL,
  family_name TEXT NOT NULL,
  share_code TEXT UNIQUE,
  members_json TEXT, -- Array of FamilyMember
  events_json TEXT, -- Array of FamilyEvent
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);
```

#### Cloudflare Workers

**Endpoints Needed:**

| Method | Endpoint                              | Purpose                    | Auth |
| ------ | ------------------------------------- | -------------------------- | ---- |
| POST   | `/api/celandar/book`                  | Public booking submission  | None |
| GET    | `/api/celandar/availability/:ownerId` | Get public availability    | None |
| GET    | `/api/celandar/bookings`              | List owner's bookings      | JWT  |
| POST   | `/api/celandar/sync/push`             | Push data to cloud         | JWT  |
| GET    | `/api/celandar/sync/pull`             | Pull data from cloud       | JWT  |
| POST   | `/api/celandar/family/join`           | Join family via share code | JWT  |

### 3.2 External Services

#### Resend (Email)

**API Key:** `RESEND_API_KEY` (env var)

**Templates:**

1. **Owner New Booking**
   - To: Owner email
   - Subject: "New booking: {clientName} - {linkTitle}"
   - Content: Booking details + link to view

2. **Booker Confirmation**
   - To: Client email
   - Subject: "You're booked! {linkTitle}"
   - Content: Confirmation + calendar invite attachment

3. **Reminder (24h before)**
   - To: Both parties
   - Subject: "Reminder: {linkTitle} tomorrow"

#### Twilio (SMS)

**API Keys:** `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_PHONE_NUMBER`

**Usage:** Premium only, owner opt-in

**Messages:**

- "New Celandar booking: {clientName} for {linkTitle} on {day} at {time}"
- "Reminder: You have {linkTitle} in 1 hour"

### 3.3 Sync Architecture

**Local-First Strategy:**

1. User creates data locally (localStorage)
2. Premium users: Sync to cloud on change
3. Free users: Data stays local only
4. Public booking: Fetches from cloud (if synced)

**Sync Flow:**

```
User Action → localStorage → (if premium) → Worker → D1
                                    ↓
                              BroadcastChannel (cross-tab)
```

### 3.4 Frontend Polish

#### Remaining Work

- [ ] Calendar invite generation (.ics files)
- [ ] Timezone handling in public booking
- [ ] Booking confirmation/cancellation UI
- [ ] Analytics dashboard (premium)
- [ ] Mobile responsiveness testing
- [ ] Dark mode refinements

---

## 4. Implementation Roadmap

### Phase 1: Core Booking (Week 1)

**Goal:** Basic booking flow works end-to-end

- [ ] Create D1 tables
- [ ] Build `POST /api/celandar/book` worker
- [ ] Integrate Resend for confirmation emails
- [ ] Test public booking page → D1 → owner notification

**Acceptance:**

- Can create booking link locally
- Public page shows form
- Booking submits to D1
- Owner receives email

### Phase 2: Sync & Availability (Week 2)

**Goal:** Real-time availability for premium users

- [ ] Build sync workers (push/pull)
- [ ] Add availability sync to D1
- [ ] Update public page to fetch real availability
- [ ] Premium paywall enforcement

**Acceptance:**

- Premium user sets availability
- Availability syncs to cloud
- Public page shows only available slots
- Free users see "email to book" form

### Phase 3: Notifications & Polish (Week 3)

**Goal:** Complete user experience

- [ ] Twilio SMS integration
- [ ] Reminder emails (24h, 1h before)
- [ ] Calendar invite (.ics) generation
- [ ] Mobile testing & fixes
- [ ] Analytics for premium

**Acceptance:**

- SMS notifications work
- Reminders send automatically
- Calendar invites download
- Mobile UX is smooth

### Phase 4: Testing & Launch (Week 4)

**Goal:** Production ready

- [ ] End-to-end testing all flows
- [ ] Load testing workers
- [ ] Security audit (input validation)
- [ ] Stripe price verification
- [ ] Documentation updates

---

## 5. Technical Specifications

### 5.1 Database Schema (Detailed)

**celandar_booking_links**

```sql
id: UUID (PK)
owner_id: UUID (FK to auth users)
slug: VARCHAR(50) UNIQUE
 title: VARCHAR(200)
description: TEXT (nullable)
duration: INTEGER (minutes)
buffer_minutes: INTEGER (default 0)
max_advance_days: INTEGER (default 30)
min_advance_hours: INTEGER (default 1)
color: VARCHAR(7) (hex)
is_enabled: BOOLEAN (default true)
created_at: TIMESTAMP
updated_at: TIMESTAMP

Indexes:
- slug (unique)
- owner_id (for listing user's links)
```

**celandar_bookings**

```sql
id: UUID (PK)
link_id: UUID (FK)
owner_id: UUID (FK)
day: VARCHAR(3) (Mon-Sun)
start_time: VARCHAR(5) (HH:MM)
end_time: VARCHAR(5) (HH:MM)
client_name: VARCHAR(200)
client_email: VARCHAR(254)
client_phone: VARCHAR(20) (nullable)
notes: TEXT (nullable)
status: VARCHAR(20) (pending/confirmed/cancelled/completed/no-show)
reminder_sent: BOOLEAN (default false)
created_at: TIMESTAMP

Indexes:
- link_id (for fetching link's bookings)
- owner_id (for fetching owner's bookings)
- day + start_time (for availability checks)
```

### 5.2 Worker Pseudocode

**POST /api/celandar/book**

```typescript
export async function onRequestPost(context) {
  const { slug, day, startTime, endTime, name, email, phone, notes } = await context.request.json();

  // 1. Validate input
  if (!slug || !day || !startTime || !endTime || !name || !email) {
    return new Response('Missing required fields', { status: 400 });
  }

  // 2. Find booking link
  const link = await context.env.DB.prepare(
    'SELECT * FROM celandar_booking_links WHERE slug = ? AND is_enabled = 1'
  )
    .bind(slug)
    .first();

  if (!link) {
    return new Response('Booking link not found', { status: 404 });
  }

  // 3. Check availability (not already booked)
  const existing = await context.env.DB.prepare(
    'SELECT id FROM celandar_bookings WHERE link_id = ? AND day = ? AND start_time = ? AND status != "cancelled"'
  )
    .bind(link.id, day, startTime)
    .first();

  if (existing) {
    return new Response('Time slot already booked', { status: 409 });
  }

  // 4. Create booking
  const bookingId = crypto.randomUUID();
  await context.env.DB.prepare(
    'INSERT INTO celandar_bookings (id, link_id, owner_id, day, start_time, end_time, client_name, client_email, client_phone, notes) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
  )
    .bind(
      bookingId,
      link.id,
      link.owner_id,
      day,
      startTime,
      endTime,
      name,
      email,
      phone || null,
      notes || null
    )
    .run();

  // 5. Send emails via Resend
  await sendOwnerNotification(context.env.RESEND_API_KEY, link, {
    name,
    email,
    day,
    startTime,
    endTime,
  });
  await sendBookerConfirmation(context.env.RESEND_API_KEY, email, link, {
    name,
    day,
    startTime,
    endTime,
  });

  // 6. Send SMS if premium
  const owner = await getOwnerProfile(link.owner_id);
  if (owner.hasPremium && owner.allowSMS) {
    await sendOwnerSMS(context.env.TWILIO, owner.phone, {
      name,
      linkTitle: link.title,
      day,
      startTime,
    });
  }

  return Response.json({ success: true, bookingId });
}
```

### 5.3 Environment Variables

```bash
# D1 Database
CELANDAR_DB=celander-db

# Resend (Email)
RESEND_API_KEY=re_xxx
RESEND_FROM_EMAIL=bookings@celander.app
RESEND_FROM_NAME=Celandar

# Twilio (SMS - Premium)
TWILIO_ACCOUNT_SID=AC_xxx
TWILIO_AUTH_TOKEN=xxx
TWILIO_PHONE_NUMBER=+1234567890

# Stripe
STRIPE_WEBHOOK_SECRET_CELANDAR=whsec_xxx
```

---

## 6. Testing Strategy

### 6.1 Manual Test Cases

**Business View:**

1. Create booking link
2. Set availability (Mon-Fri 9-5)
3. Copy link
4. Open in incognito
5. Book a slot
6. Verify owner receives email
7. Verify booking appears in dashboard

**Personal View:**

1. Create friend group
2. Create open invite
3. Share link
4. Friend RSVPs
5. Verify attendee list updates

**Family View:**

1. Create family
2. Add members
3. Create event
4. Verify all members see it

### 6.2 Automated Tests

```typescript
// Example test structure
describe('Celandar Booking Flow', () => {
  it('should create booking link', async () => {
    // Test store action
  });

  it('should submit public booking', async () => {
    // Test worker endpoint
  });

  it('should prevent double booking', async () => {
    // Test availability check
  });
});
```

---

## 7. Deployment Checklist

### Pre-Launch

- [ ] D1 migrations applied
- [ ] Workers deployed
- [ ] Resend domain verified
- [ ] Twilio phone number purchased
- [ ] Stripe products created
- [ ] Environment variables set
- [ ] Sentry error tracking enabled

### Launch Day

- [ ] Smoke test all flows
- [ ] Monitor worker logs
- [ ] Check email delivery rates
- [ ] Verify paywall works

### Post-Launch

- [ ] Analytics dashboard
- [ ] User feedback collection
- [ ] Performance monitoring
- [ ] Bug triage process

---

## 8. Open Questions

1. **Free Tier Public Booking:** Should free users get a simple email form, or no public page at all?
2. **Booking Limits:** Should there be rate limiting on public bookings (prevent spam)?
3. **Timezone Handling:** Store all times in UTC? Or owner's timezone?
4. **Calendar Invites:** Generate .ics files client-side or worker-side?
5. **Family Sharing:** Real-time sync or pull-to-refresh?

---

## 9. Resources

### Documentation

- `WORKER_ARCHITECTURE.md` - Detailed worker design
- `SYNC_ARCHITECTURE.md` - TACo sync patterns
- `FEATURE_GATING.md` - Premium feature implementation

### Code

- Schema: `src/schemas/celander.schema.ts`
- Store: `src/components/celander/store.ts`
- Views: `src/components/celander/views/`

### External

- Resend Docs: https://resend.com/docs
- Twilio Docs: https://www.twilio.com/docs
- D1 Docs: https://developers.cloudflare.com/d1/

---

**Next Action:** Begin Phase 1 - Create D1 tables and basic booking worker.
