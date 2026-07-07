# Celandar Worker Architecture

## Public Booking Flow

### 1. Visitor Opens Booking Link

```
GET /b/{slug} → PublicBookingPage (frontend)
```

### 2. Visitor Submits Booking

```
POST /api/celandar/book
{
  slug: string,
  day: string,
  startTime: string,
  endTime: string,
  name: string,
  email: string,
  phone?: string,
  notes?: string
}
```

**Worker Actions:**

1. Validate booking link exists and is enabled
2. Check availability (not already booked)
3. Store booking in D1:
   ```sql
   INSERT INTO celandar_bookings (link_id, owner_id, day, start_time, end_time,
     client_name, client_email, client_phone, notes, status, created_at)
   VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', datetime('now'))
   ```
4. Send confirmation emails via Resend:
   - To owner: "New booking request"
   - To booker: "Booking confirmed"
5. If owner has Celandar Extras + SMS enabled:
   - Send SMS via Twilio

### 3. Owner Views Bookings

```
GET /api/celandar/bookings (requires auth)
Returns: Array of BusinessMeeting records
```

## Email Templates

### Owner Notification (Resend)

```
Subject: New booking: {clientName} - {linkTitle}
From: bookings@celander.app

{clientName} booked {linkTitle}
When: {day}, {startTime} - {endTime}
Email: {clientEmail}
Phone: {clientPhone}
Notes: {notes}

View all bookings: https://celander.app
```

### Booker Confirmation (Resend)

```
Subject: You're booked! {linkTitle}
From: bookings@celander.app

Hi {clientName},

You're confirmed for {linkTitle}
When: {day}, {startTime} - {endTime}

Add to calendar: [Google] [Outlook] [iCal]
```

## SMS Notifications (Twilio)

**Owner SMS (Celandar Extras):**

```
New booking: {clientName} for {linkTitle} on {day} at {startTime}
```

## D1 Schema

```sql
-- Booking links (synced from localStorage for premium users)
CREATE TABLE celandar_booking_links (
  id TEXT PRIMARY KEY,
  owner_id TEXT NOT NULL,
  slug TEXT UNIQUE NOT NULL,
  title TEXT NOT NULL,
  description TEXT,
  duration INTEGER NOT NULL,
  color TEXT,
  is_enabled BOOLEAN DEFAULT 1,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- Bookings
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
  status TEXT DEFAULT 'pending', -- pending, confirmed, cancelled, completed, no-show
  reminder_sent BOOLEAN DEFAULT 0,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- Availability (for public booking sync)
CREATE TABLE celandar_availability (
  owner_id TEXT PRIMARY KEY,
  business_json TEXT, -- JSON of BusinessAvailability
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);
```

## Sync Strategy

### Free Users

- Bookings stored locally only
- No public booking page (or manual sharing only)
- Can create booking links but not share them publicly

### Premium Users (Celandar Extras)

- Booking links sync to cloud
- Public booking page active
- Real-time availability
- SMS/Email notifications
- Multi-device sync

## Implementation Priority

1. **Phase 1**: Local booking links, no public page
2. **Phase 2**: Public booking page with simple form (email owner)
3. **Phase 3**: Real-time availability + instant confirmation
4. **Phase 4**: SMS notifications + calendar invites
