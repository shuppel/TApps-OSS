# BrainGate Sync Integration

**How the BrainGate browser extension syncs with TACo cloud services**

Last Updated: March 2026

---

## Overview

BrainGate uses a simplified sync model compared to Tempo/Tenure because:

1. **Settings are small** - Just category configurations, not large datasets
2. **Server wins** - No complex merge logic, latest settings override
3. **One-way for codes** - Unlock codes are server-authoritative only

---

## Sync Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                     BROWSER EXTENSION                            │
│                                                                 │
│  ┌─────────────────┐    ┌─────────────────┐                    │
│  │  Background     │    │  chrome.storage │                    │
│  │  Service Worker │◄──►│     .local      │                    │
│  └────────┬────────┘    └─────────────────┘                    │
│           │                                                     │
│           │ Auth Token                                          │
│           ▼                                                     │
└───────────┼─────────────────────────────────────────────────────┘
            │
            │ HTTPS
            ▼
┌─────────────────────────────────────────────────────────────────┐
│                     TACO CLOUD                                   │
│                                                                 │
│  ┌──────────────────────────────────────────────────────────┐  │
│  │                 Cloudflare Pages Functions                │  │
│  │                                                          │  │
│  │  /api/brain-gate/sync           - Settings sync          │  │
│  │  /api/brain-gate/request-deletion-code - Generate code   │  │
│  │  /api/brain-gate/validate-code  - Verify unlock code     │  │
│  │  /api/brain-gate/analytics      - Usage stats upload     │  │
│  │  /api/brain-gate/analytics/sync - Daily analytics sync  │  │
│  │  /api/brain-gate/dashboard      - Dashboard aggregation │  │
│  │                                                          │  │
│  └────────────────────────┬─────────────────────────────────┘  │
│                           │                                     │
│                           ▼                                     │
│  ┌──────────────────────────────────────────────────────────┐  │
│  │                   Cloudflare D1                           │  │
│  │                                                          │  │
│  │  brain_gate_settings  - User configurations              │  │
│  │  brain_gate_codes     - Unlock codes                     │  │
│  │  brain_gate_analytics   - Daily usage stats per device   │  │
│  │  brain_gate_streaks     - Streak tracking               │  │
│  │  brain_gate_top_domains - Domain block frequency        │  │
│  │                                                          │  │
│  └──────────────────────────────────────────────────────────┘  │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
```

---

## API Endpoints

### POST /api/brain-gate/sync

Bidirectional settings sync.

**Request:**

```typescript
interface SyncRequest {
  action: 'push' | 'pull' | 'full';
  localVersion: number;
  settings?: BrainGateSettings; // Required for 'push' and 'full'
}
```

**Response:**

```typescript
interface SyncResponse {
  success: boolean;
  serverVersion: number;
  settings?: BrainGateSettings; // Returned for 'pull' and 'full'
  conflict?: boolean; // True if server had newer version
}
```

**Logic:**

- `pull`: Return server settings if serverVersion > localVersion
- `push`: Update server settings, increment version
- `full`: Pull first, then push if local is newer

---

### POST /api/brain-gate/request-deletion-code

Generate a 50-character unlock code.

**Request:** (empty body, auth via headers)

**Response:**

```typescript
interface CodeResponse {
  codeId: string;
  code: string; // 50-character code
  expiresAt: number; // Unix timestamp (15 min from now)
  expiresInMinutes: number;
}
```

**Error Codes:**

- `SUBSCRIPTION_REQUIRED` - No active BrainGate or TACo Club subscription
- `RATE_LIMITED` - More than 3 codes requested in past hour

---

### POST /api/brain-gate/validate-code

Verify an unlock code entered in the extension.

**Request:**

```typescript
interface ValidateRequest {
  codeHash: string; // SHA-256 of entered code
}
```

**Response:**

```typescript
interface ValidateResponse {
  valid: boolean;
  error?: 'INVALID' | 'EXPIRED' | 'ALREADY_USED';
  unlockDurationMinutes?: number; // 5 minutes on success
}
```

---

### POST /api/brain-gate/analytics

Upload aggregated usage statistics.

**Request:**

```typescript
interface AnalyticsUpload {
  period: string; // "2026-03-07"
  stats: {
    blockedAttempts: number;
    puzzlesSolved: number;
    puzzlesAbandoned: number;
    accessGrantedCount: number;
    categoryCounts: Record<CategoryId, number>;
  };
}
```

**Response:**

```typescript
interface AnalyticsResponse {
  success: boolean;
  streak: number; // Current clean streak (days)
}
```

---

### POST /api/brain-gate/analytics/sync

Upload daily analytics from extension (called every 4 hours).

**Request:**

```typescript
interface AnalyticsSyncRequest {
  deviceId: string;
  date: string; // YYYY-MM-DD
  stats: {
    sitesBlocked: number;
    puzzlesSolved: number;
    puzzlesFailed: number;
    timeSavedMs: number;
    pornBlocks: number;
    socialBlocks: number;
    entertainmentBlocks: number;
    fatigueEvents: number;
    accessGranted: number;
  };
  topDomains?: Array<{
    domain: string;
    category: string;
    count: number;
  }>;
  streak?: {
    current: number;
    lastActiveDate: string;
  };
}
```

**Response:**

```typescript
interface AnalyticsSyncResponse {
  success: boolean;
  syncedAt: number;
}
```

---

### GET /api/brain-gate/dashboard

Aggregated dashboard data for authenticated users.

**Response:**

```typescript
interface DashboardResponse {
  stats: {
    today: {
      sitesBlocked;
      puzzlesSolved;
      puzzlesFailed;
      timeSavedMs;
      fatigueEvents;
      accessGranted;
    };
    week: { sitesBlocked; puzzlesSolved; timeSavedMs };
    month: { sitesBlocked; puzzlesSolved; timeSavedMs };
    allTime: { sitesBlocked; puzzlesSolved; timeSavedMs };
  };
  categories: {
    today: { pornography; socialMedia; entertainment };
    week: { pornography; socialMedia; entertainment };
  };
  streak: { current; longest; lastActiveDate };
  devices: Array<{ deviceId; deviceType; browserName; osName; lastHeartbeatAt; isActive }>;
  buddies: Array<{ id; name; email; relationship; verified }>;
  topDomains: Array<{ domain; category; count }>;
  dailyBreakdown: Array<{
    date;
    sitesBlocked;
    puzzlesSolved;
    timeSavedMs;
    pornBlocks;
    socialBlocks;
    entertainmentBlocks;
  }>;
}
```

---

## Sync Flow

### Initial Setup (Account Link)

```
1. User clicks "Connect TACo Account" in extension popup
2. Extension opens TACo web app in new tab
3. User logs in (if needed)
4. Web app generates account link token
5. User clicks "Connect Extension"
6. Extension receives token via postMessage or URL param
7. Extension stores AccountLink in config
8. Extension performs initial sync (pull from server)
```

### Ongoing Sync

```
1. Extension starts (browser opens, extension installed)
2. Check AccountLink exists and subscription valid
3. Perform sync pull to get latest server settings
4. If server version > local version:
   a. Update local settings
   b. Update local version
5. Register listener for settings changes
6. On settings change:
   a. Increment local version
   b. Push to server
   c. Server stores and returns new version
```

### Conflict Resolution

BrainGate uses **last-write-wins** with server authority:

1. Push includes localVersion
2. Server compares to stored version
3. If localVersion < serverVersion:
   - Return `conflict: true`
   - Include server settings in response
   - Extension should adopt server settings
4. If localVersion >= serverVersion:
   - Accept push
   - Increment server version
   - Return new version

---

## Unlock Code Flow

### Code Generation

```
┌──────────────┐    ┌──────────────┐    ┌──────────────┐
│  TACo Web    │    │   API        │    │     D1       │
│   App        │    │  Function    │    │  Database    │
└──────┬───────┘    └──────┬───────┘    └──────┬───────┘
       │                   │                   │
       │ POST /request-deletion-code           │
       │──────────────────►│                   │
       │                   │                   │
       │                   │ Check auth        │
       │                   │ Check subscription│
       │                   │ Check rate limit  │
       │                   │                   │
       │                   │ Generate 50-char  │
       │                   │ random code       │
       │                   │                   │
       │                   │ INSERT code       │
       │                   │──────────────────►│
       │                   │                   │
       │                   │◄──────────────────│
       │                   │                   │
       │◄──────────────────│                   │
       │  { code, expiresAt }                  │
       │                   │                   │
       │ Render on canvas  │                   │
       │ (non-copyable)    │                   │
```

### Code Validation

```
┌──────────────┐    ┌──────────────┐    ┌──────────────┐
│  Extension   │    │   API        │    │     D1       │
│              │    │  Function    │    │  Database    │
└──────┬───────┘    └──────┬───────┘    └──────┬───────┘
       │                   │                   │
       │ POST /validate-code                   │
       │ { codeHash }      │                   │
       │──────────────────►│                   │
       │                   │                   │
       │                   │ SELECT by hash    │
       │                   │──────────────────►│
       │                   │                   │
       │                   │◄──────────────────│
       │                   │                   │
       │                   │ Check:            │
       │                   │ - Exists?         │
       │                   │ - Not expired?    │
       │                   │ - Not used?       │
       │                   │                   │
       │                   │ If valid:         │
       │                   │ UPDATE used_at    │
       │                   │──────────────────►│
       │                   │                   │
       │◄──────────────────│                   │
       │ { valid: true,    │                   │
       │   unlockDuration: 5 }                 │
       │                   │                   │
       │ Set settings-     │                   │
       │ Unlocked = true   │                   │
       │ for 5 minutes     │                   │
```

---

## Authentication

### Extension → API

The extension authenticates using the same JWT system as the web app:

1. AccountLink stores `syncToken` (JWT)
2. Extension includes token in `Authorization: Bearer <token>` header
3. API validates JWT and extracts user_id
4. API checks user has valid subscription

### Token Refresh

1. Extension monitors token expiry
2. If token expires soon (<1 hour), request refresh
3. Call `/api/auth/refresh` with current token
4. Store new token in AccountLink

---

## Offline Behavior

BrainGate is designed to work fully offline:

| Feature             | Offline Behavior                        |
| ------------------- | --------------------------------------- |
| **Blocking**        | Works using cached category settings    |
| **Puzzles**         | Generated locally, no server needed     |
| **Settings Change** | Stored locally, synced when online      |
| **Unlock Codes**    | NOT available offline (requires server) |
| **Analytics**       | Queued locally, uploaded when online    |

---

## Rate Limits

| Endpoint                 | Limit       | Window   |
| ------------------------ | ----------- | -------- |
| `/sync`                  | 60 requests | per hour |
| `/request-deletion-code` | 3 requests  | per hour |
| `/validate-code`         | 10 requests | per hour |
| `/analytics`             | 24 requests | per day  |
| `/analytics/sync`        | 6 requests  | per day  |
| `/dashboard`             | 60 requests | per hour |

---

## Error Handling

### Network Errors

```typescript
async function syncWithRetry(maxRetries = 3): Promise<SyncResult> {
  for (let i = 0; i < maxRetries; i++) {
    try {
      return await performSync();
    } catch (error) {
      if (i === maxRetries - 1) throw error;
      await sleep(Math.pow(2, i) * 1000); // Exponential backoff
    }
  }
}
```

### Subscription Expired

1. API returns `SUBSCRIPTION_REQUIRED` error
2. Extension shows "Subscription expired" message
3. Settings remain locked
4. Blocking continues with cached settings (degraded mode)
5. User directed to TACo pricing page

---

## Security Considerations

### Code Generation

- 50 characters from alphanumeric charset (62 chars)
- Cryptographically secure random generation
- ~296 bits of entropy
- Codes are single-use and expire in 15 minutes

### Code Transmission

- Code sent to web app only (HTTPS)
- Rendered on canvas (not in DOM text)
- User must manually transcribe
- No clipboard access, no OCR-friendly format

### Code Storage

- Server stores SHA-256 hash, not plaintext
- Validation compares hashes
- Code deleted from client memory after render

---

## See Also

- **DATA_MODEL.md** - Entity definitions
- **VISION.md** - BrainGate philosophy
- **docs/core/SYNC_ARCHITECTURE.md** - Overall TACo sync system
