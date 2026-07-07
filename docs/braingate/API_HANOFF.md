# Brain Gate Extension - API Integration Handoff

**For:** Brain Gate Extension Development Team  
**From:** TACo Web Backend Team  
**Date:** 2026-03-23

---

## Overview

The TACo web app backend provides all API endpoints required for the Brain Gate browser extension. This document serves as the integration guide for the extension team.

## Base URLs

| Environment | URL                                | Notes                                            |
| ----------- | ---------------------------------- | ------------------------------------------------ |
| Development | `http://localhost:8787`            | Local `pnpm run dev`                             |
| Preview     | `*.pages.dev`                      | PR preview deployments (Cloudflare auto-creates) |
| Staging     | `https://staging.thoughtfulapp.co` | PR branches merged to staging                    |
| Production  | `https://www.thoughtfulapp.co`     | Main branch deployed to production               |

## Authentication

### Flow 1: Magic Link with Polling (Recommended for Extension)

```
1. POST /api/auth/request-magic-link { email }
   → Returns: { success: true, requestId: "uuid" }

2. Poll GET /api/auth/poll?requestId=<uuid> every 2 seconds
   → Returns: { status: "pending" | "verified" | "expired" | "invalid" }
   → When verified: { status: "verified", sessionToken: "jwt..." }

3. Store sessionToken in extension storage
```

### Flow 2: Dev Mode (Local Development Only)

In development/staging, you can skip email entirely:

```typescript
POST /api/auth/request-magic-link { email }
→ Returns: { success: true, devSessionToken: "jwt..." }
```

The extension should check for `devSessionToken` and use it directly.

### Validating Session

All authenticated endpoints require `Authorization: Bearer <token>` header.

```
POST /api/auth/validate
Headers: Authorization: Bearer <token>

Response:
{
  userId: string;
  email: string;
  subscriptions: string[];  // ["brain_gate", "taco_club"]
  subscriptionDetails: Record<string, {...}>;
  stripeCustomerId: string | null;
  createdAt: number;
}
```

---

## API Endpoints

### Group 1: Analytics Sync

Sync daily usage stats every 4 hours:

```
POST /api/brain-gate/analytics/sync
Headers: Authorization: Bearer <token>

Request:
{
  deviceId: string;           // UUID, persists across sessions
  date: string;               // YYYY-MM-DD (local date)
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
    category: 'pornography' | 'socialMedia' | 'entertainment';
    count: number;
  }>;
  streak?: {
    current: number;
    lastActiveDate: string;  // YYYY-MM-DD
  };
}

Response: { success: true, syncedAt: number }
```

### Group 2: Heartbeat

Send heartbeat every 4 hours to confirm extension is active:

```
POST /api/accountability/heartbeat
Headers: Authorization: Bearer <token>

Request:
{
  deviceId: string;
  browserInfo: {
    name: string;      // "Chrome", "Firefox", "Edge"
    version: string;  // "120.0.0"
    userAgent: string;
  };
  osInfo: {
    name: string;     // "Windows", "macOS", "Linux"
    version: string;
  };
  extensionVersion: string;
}

Response: { received: true, serverTime: number, deviceRegistered: boolean }
```

Get list of registered devices:

```
GET /api/accountability/devices
Headers: Authorization: Bearer <token>

Response:
{
  devices: Array<{
    deviceId: string;
    deviceType: string;
    browserInfo: { name: string; version: string };
    osInfo: { name: string; version: string };
    lastHeartbeatAt: number;
    firstSeenAt: number;
    isActive: boolean;
  }>;
}
```

### Group 3: Accountability Buddies

List buddies (for extension popup):

```
GET /api/accountability/buddies
Headers: Authorization: Bearer <token>

Response:
{
  buddies: Array<{
    id: string;
    name: string;
    email: string;
    relationship?: string;
    addedAt: number;
    verified: boolean;
    lastNotifiedAt?: number;
  }>;
}
```

### Group 4: Deletion Codes

Generate a 50-character code user must type (for settings protection):

```
POST /api/brain-gate/request-deletion-code
Headers: Authorization: Bearer <token>

Response:
{
  codeId: string;           // UUID
  code: string;             // 50-char code (DISPLAY NON-COPYABLE)
  expiresAt: number;        // Unix ms
  expiresInMinutes: number;
}
```

Validate typed code:

```
POST /api/brain-gate/validate-deletion-code
Headers: Authorization: Bearer <token>

Request:
{ code: string; codeId: string }

Response: { valid: boolean; error?: string }
```

### Group 5: History Sync (Premium Feature)

Requires user to opt-in via web app settings first.

```
POST /api/accountability/history/sync
Headers: Authorization: Bearer <token>

Request:
{
  deviceId: string;
  history: Array<{
    domain: string;
    category: 'socialMedia' | 'entertainment' | 'pornography';
    date: string;        // YYYY-MM-DD
    seconds: number;     // Time spent
    accessCount: number;
  }>;
}

Response:
{
  success: true;
  entriesSynced: number;
  errors: number;
  serverTime: number;
}
```

### Group 6: Journal Sync (Premium Feature)

Requires `brain_gate` or `taco_club` subscription.

Push journal entries:

```
POST /api/sync/brain-gate/push
Headers: Authorization: Bearer <token>

Request:
{
  entries: Array<{
    id: string;
    prompt: string;
    response: string;
    word_count: number;
    created_at: number;
  }>;
  deviceId: string;
}

Response: { success: boolean; syncedCount: number; version: number }
```

Pull journal entries:

```
POST /api/sync/brain-gate/pull
Headers: Authorization: Bearer <token>

Request: { localVersion?: number; deviceId: string }

Response:
{
  entries: JournalEntry[];
  version: number;
  upToDate?: boolean;
}
```

---

## Subscription Requirements

Most features work for all users. Premium features require subscription:

```typescript
const PREMIUM_FEATURES = ['brain_gate', 'taco_club'];
// - Journal sync (push/pull)
// - Extended history retention
```

Check subscription via `/api/auth/validate` response.

---

## Error Handling

| Status | Meaning               | Action              |
| ------ | --------------------- | ------------------- |
| 401    | Auth required         | Prompt login        |
| 403    | Subscription required | Show upgrade prompt |
| 429    | Rate limited          | Wait and retry      |
| 500    | Server error          | Log and retry later |

---

## Known Issues / Notes

1. **History sync field names**: Accepts both `history[]` (spec) and `entries[]` (legacy)
2. **Dev mode**: In staging/development, `devSessionToken` is returned directly
3. **Device ID**: Generate once and persist in extension storage - don't recreate on each launch

---

## Background Jobs

The accountability cron worker runs in `workers/accountability-cron/`:

| Job                  | Schedule | Purpose                                    |
| -------------------- | -------- | ------------------------------------------ |
| Heartbeat Monitoring | Hourly   | Detect extension deletions, notify buddies |
| (More jobs coming)   | TBD      | History reports, streak calculations       |

---

## Contact

For API questions or issues:

- Backend team: Internal slack #taco-dev
- API logs: Cloudflare Dashboard → D1 → Workers Logs

---

**Last Updated:** 2026-03-23
