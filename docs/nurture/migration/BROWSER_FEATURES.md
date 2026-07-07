# Nurture: New Browser-Specific Features

> Features designed specifically for the web platform to compensate for lost native capabilities and enhance the user experience.

---

## Critical Challenge

The original Nurture app automatically detected:

- **Calls**: Who you called, duration, frequency
- **SMS**: Message patterns, response times
- **Contacts**: Full device contact list

**None of these are available on the web.** Users must manually:

1. Import contacts (one-time setup)
2. Log interactions (ongoing)

This document describes features designed to make this process as frictionless as possible.

---

## 1. Contact Import Wizard

### Purpose

Replace automatic device contact sync with a guided import experience supporting multiple sources.

### Supported Formats

#### 1.1 vCard (.vcf)

**Source**: Exported from iPhone, Android, Outlook, Gmail, etc.

```typescript
interface VCardContact {
  fullName: string;
  givenName?: string;
  familyName?: string;
  emails: string[];
  phones: string[];
  organization?: string;
  title?: string;
  photo?: string; // Base64 or URL
  notes?: string;
}
```

**Implementation**:

- Parse vCard 3.0/4.0 format
- Handle multi-value fields (multiple phones/emails)
- Extract photo data if present
- Map to Nurture Contact schema

#### 1.2 CSV

**Source**: Exported from spreadsheets, other apps, or manual creation.

**Expected columns**:
| Column | Required | Maps To |
|--------|----------|---------|
| Name | Yes | `name` |
| Email | No | `email` |
| Phone | No | `phoneNumber` |
| Type | No | `relationshipType` (FAMILY/FRIEND/BUSINESS) |
| Notes | No | `notes` |

**Implementation**:

- Auto-detect delimiter (comma, semicolon, tab)
- Header row detection
- Column mapping UI for non-standard headers
- Preview before import

#### 1.3 Google Contacts (OAuth)

**Source**: Direct API access with user authorization.

**OAuth Flow**:

```
1. User clicks "Import from Google"
2. Redirect to Google OAuth consent
3. User grants contacts.readonly permission
4. Receive auth code, exchange for tokens (server-side)
5. Fetch contacts via People API
6. Parse and import
```

**API Endpoint**: `https://people.googleapis.com/v1/people/me/connections`

**Scope**: `https://www.googleapis.com/auth/contacts.readonly`

**Implementation**:

- Server-side token exchange (Cloudflare Worker)
- Paginated fetching for large contact lists
- Extract name, email, phone, photo
- Handle Google-specific metadata (labels, groups)

#### 1.4 LinkedIn Export

**Source**: LinkedIn data export (Settings > Get a copy of your data > Connections)

**File format**: CSV with specific columns:

- First Name, Last Name
- Email Address
- Company, Position
- Connected On (date)

**Implementation**:

- Detect LinkedIn format automatically
- Map company/position to `connectionContext`
- Set `connectionOrigin` to "WORK"
- Parse connection date as metadata

### Duplicate Detection

Before importing, detect potential duplicates:

```typescript
function findDuplicates(newContact: ContactInput, existingContacts: Contact[]): Contact[] {
  return existingContacts.filter((existing) => {
    // Exact email match
    if (newContact.email && existing.email === newContact.email) {
      return true;
    }
    // Exact phone match (normalized)
    if (
      newContact.phoneNumber &&
      normalizePhone(existing.phoneNumber) === normalizePhone(newContact.phoneNumber)
    ) {
      return true;
    }
    // Fuzzy name match (>85% similarity)
    if (stringSimilarity(newContact.name, existing.name) > 0.85) {
      return true;
    }
    return false;
  });
}
```

**Duplicate resolution UI**:

- Show side-by-side comparison
- Options: Skip, Merge, Import as new
- Bulk actions for many duplicates

### Import Wizard UI Flow

```
Step 1: Choose Source
├── Upload vCard file
├── Upload CSV file
├── Connect Google account
└── Upload LinkedIn export

Step 2: Preview & Mapping
├── Show first 10 contacts
├── Column mapping (for CSV)
└── Field preview

Step 3: Duplicate Check
├── Show potential duplicates
├── Resolution for each
└── Bulk skip option

Step 4: Import
├── Progress bar
├── Success/error count
└── View imported contacts
```

---

## 2. Recurring Interaction Patterns

### Purpose

Dramatically reduce friction for regular interactions by allowing users to log multiple contacts at once for recurring events.

### Use Cases

| Pattern              | Contacts    | Frequency | Example                               |
| -------------------- | ----------- | --------- | ------------------------------------- |
| Tuesday Soccer       | 10 people   | Weekly    | "We played soccer" -> logs for all 10 |
| Monthly Book Club    | 8 people    | Monthly   | "Met for book club" -> logs for all 8 |
| Daily Standup        | 5 coworkers | Daily     | "Had standup" -> logs for all 5       |
| Sunday Family Dinner | 6 family    | Weekly    | "Had dinner" -> logs for all 6        |

### Schema

```typescript
interface RecurringPattern {
  id: string;
  name: string; // "Tuesday Soccer"
  contactIds: string[]; // 10 people in the group

  // Schedule
  frequency: 'daily' | 'weekly' | 'biweekly' | 'monthly' | 'custom';
  dayOfWeek?: number; // 2 = Tuesday
  dayOfMonth?: number; // 15 = 15th of month
  time?: string; // "19:00"

  // Defaults for quick logging
  defaultType: InteractionType; // "face-to-face"
  defaultDuration?: number; // 90 minutes
  defaultLocation?: string; // "Central Park"

  // Tracking
  lastTriggered?: string;
  nextOccurrence?: string;
  isActive: boolean;

  createdAt: string;
  updatedAt: string;
}
```

### Quick Log Flow

```
1. User opens "Log Interaction"
2. Sees list of recurring patterns
3. Taps "Tuesday Soccer"
4. Confirms date/time (defaults to pattern schedule)
5. Optional: Add notes, adjust quality per person
6. Submit -> Creates 10 interaction records
```

### Pattern Management UI

```
Recurring Patterns
├── [+] Create New Pattern
│
├── Tuesday Soccer (Weekly, Tuesdays)
│   ├── 10 contacts
│   ├── Last: Jan 21, 2026
│   └── [Log Now] [Edit] [Pause]
│
├── Book Club (Monthly, 2nd Saturday)
│   ├── 8 contacts
│   ├── Last: Jan 11, 2026
│   └── [Log Now] [Edit] [Pause]
│
└── Family Dinner (Weekly, Sundays)
    ├── 6 contacts
    ├── Last: Jan 19, 2026
    └── [Log Now] [Edit] [Pause]
```

### Smart Suggestions

The system can suggest creating patterns when:

- User logs the same group of contacts 3+ times
- User logs interactions at the same time weekly
- Multiple contacts share tags/groups

---

## 3. Quick Interaction Logging

### Purpose

Make logging a single interaction as fast as possible - accessible from anywhere in the app.

### Global Quick Log Button

Persistent floating action button (FAB) or keyboard shortcut:

- **Mobile**: FAB in bottom-right corner
- **Desktop**: `Ctrl/Cmd + L` keyboard shortcut
- **Both**: Access from header menu

### Quick Log Modal

```
┌─────────────────────────────────────┐
│  Log Interaction                 X  │
├─────────────────────────────────────┤
│                                     │
│  Who? [____________________] ?      │
│        (autocomplete contact name)  │
│                                     │
│  Type:  [phone] [text] [video]      │
│         [f2f] [email] [social]      │
│                                     │
│  When? [Today     v] [Now    v]     │
│                                     │
│  Quality: **** (4/5)                │
│                                     │
│  Notes (optional):                  │
│  [_______________________________]  │
│                                     │
│  [From Pattern v]  [Save]           │
│                                     │
└─────────────────────────────────────┘
```

### Contact Autocomplete

Fast fuzzy search with recent contacts prioritized:

1. Show 5 most recent contacts
2. Type to filter (fuzzy match)
3. Show layer indicator (L0, L1, etc.)
4. Keyboard navigation (arrows + enter)

---

## 4. Browser Push Notifications

### Purpose

Replace native push notifications with browser-based reminders for check-ins and pattern triggers.

### Implementation

**Service Worker Registration**:

```typescript
// Register service worker for push
if ('serviceWorker' in navigator && 'PushManager' in window) {
  const registration = await navigator.serviceWorker.register('/sw.js');
  const subscription = await registration.pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey: VAPID_PUBLIC_KEY,
  });
}
```

### Notification Types

| Type              | Trigger              | Message                                       |
| ----------------- | -------------------- | --------------------------------------------- |
| Check-in reminder | Days since contact   | "You haven't talked to [Name] in 14 days"     |
| Pattern reminder  | Schedule match       | "Tuesday Soccer is today! Tap to log"         |
| Layer violation   | Overcapacity         | "Your Inner Circle has 18 people (max 15)"    |
| Streak warning    | About to break       | "Keep your streak! Complete today's volition" |
| Badge earned      | Achievement unlocked | "You earned the Week Warrior badge!"          |

### Settings

```typescript
interface NotificationSettings {
  enabled: boolean;

  // Timing
  preferredTime: string; // "09:00"
  quietHoursStart?: string; // "22:00"
  quietHoursEnd?: string; // "08:00"

  // Types
  checkInReminders: boolean;
  patternReminders: boolean;
  layerAlerts: boolean;
  streakWarnings: boolean;
  badgeNotifications: boolean;

  // Frequency
  maxPerDay: number; // Prevent notification fatigue
}
```

---

## 5. Keyboard Shortcuts (Desktop)

### Purpose

Power user efficiency for desktop web users.

### Shortcuts

| Shortcut         | Action                   |
| ---------------- | ------------------------ |
| `Ctrl/Cmd + L`   | Open quick log modal     |
| `Ctrl/Cmd + K`   | Open contact search      |
| `Ctrl/Cmd + 1-6` | Jump to layer 0-5        |
| `Ctrl/Cmd + S`   | Start quick sort session |
| `Ctrl/Cmd + R`   | Start ranking session    |
| `Esc`            | Close modal/dialog       |
| `?`              | Show keyboard shortcuts  |

### Implementation

```typescript
function useKeyboardShortcuts() {
  onMount(() => {
    const handler = (e: KeyboardEvent) => {
      const mod = e.metaKey || e.ctrlKey;

      if (mod && e.key === 'l') {
        e.preventDefault();
        openQuickLog();
      }
      if (mod && e.key === 'k') {
        e.preventDefault();
        openSearch();
      }
      // ... etc
    };

    document.addEventListener('keydown', handler);
    onCleanup(() => document.removeEventListener('keydown', handler));
  });
}
```

---

## 6. Export & Backup

### Purpose

Allow users to download their data for backup or migration.

### Export Formats

#### 6.1 Full JSON Export

Complete data dump for backup/restore:

```typescript
interface NurtureExport {
  version: number;
  exportedAt: string;
  data: NurtureStorage;
}
```

#### 6.2 Contacts CSV

For use in other apps:

```
Name,Email,Phone,Layer,Relationship Type,Last Interaction
John Doe,john@email.com,555-1234,1,FRIEND,2026-01-20
...
```

#### 6.3 vCard Export

For import into other contact apps:

```
BEGIN:VCARD
VERSION:3.0
FN:John Doe
EMAIL:john@email.com
TEL:555-1234
END:VCARD
```

### Automatic Backups

Following AGENTS.md patterns, create automatic backups:

- Before destructive operations
- On schema migrations
- Weekly automatic backup

```typescript
const BACKUP_KEY = 'nurture_data_backup';

function saveWithBackup(data: NurtureStorage): void {
  const existing = localStorage.getItem(STORAGE_KEY);
  if (existing) {
    localStorage.setItem(BACKUP_KEY, existing);
  }
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}
```

---

## 7. Progressive Web App (PWA)

### Purpose

Allow installation as a standalone app with offline support.

### Manifest

```json
{
  "name": "Nurture - Relationship Cultivation",
  "short_name": "Nurture",
  "description": "Cultivate meaningful relationships with intention",
  "start_url": "/nurture",
  "display": "standalone",
  "background_color": "#1a1a2e",
  "theme_color": "#5e6ad2",
  "icons": [
    { "src": "/icons/nurture-192.png", "sizes": "192x192", "type": "image/png" },
    { "src": "/icons/nurture-512.png", "sizes": "512x512", "type": "image/png" }
  ]
}
```

### Offline Support

Service worker caches:

- App shell (HTML, CSS, JS)
- Icons and images
- Recent contact data (read-only when offline)

Offline behavior:

- Read contacts and history: Yes
- Log new interactions: Queue for sync
- Import contacts: No (requires file access)

---

## Implementation Priority

| Feature                    | Priority | Effort   | Impact                             |
| -------------------------- | -------- | -------- | ---------------------------------- |
| Contact Import Wizard      | HIGH     | 3 days   | Critical - no app without contacts |
| Recurring Patterns         | HIGH     | 2 days   | Critical - reduces friction 10x    |
| Quick Interaction Logging  | HIGH     | 1 day    | Essential UX                       |
| Browser Push Notifications | MEDIUM   | 2 days   | Engagement                         |
| Keyboard Shortcuts         | LOW      | 0.5 days | Power users                        |
| Export & Backup            | MEDIUM   | 1 day    | Data safety                        |
| PWA Support                | MEDIUM   | 1 day    | Installation                       |

**Recommended order**: Import Wizard -> Quick Log -> Recurring Patterns -> Notifications -> Backup -> PWA -> Shortcuts
