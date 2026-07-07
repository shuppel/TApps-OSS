# BrainGate ↔ TACo Sync Contract

> **This document is the single source of truth for communication between the BrainGate browser extension and the TACo backend.**
>
> **⚠️ MANUAL SYNC REQUIRED:** This file must be manually copied to the BrainGate extension repo when updated.
>
> - TACo (source): `docs/braingate/extension/SYNC_CONTRACT.md`
> - Extension (copy to): `docs/SYNC_CONTRACT.md`

**Last Updated:** March 2026
**Contract Version:** 1.1.0

---

## Quick Reference

| What                      | Where                                                         |
| ------------------------- | ------------------------------------------------------------- |
| **API Base URL**          | `https://thoughtfulapp.co` (prod) / configurable via settings |
| **Auth Method**           | Bearer JWT in `Authorization` header                          |
| **Subscription Required** | `brain_gate` or `taco_club`                                   |
| **Code Length**           | 50 characters                                                 |
| **Code Expiry**           | 15 minutes                                                    |
| **Code Rate Limit**       | 3 per hour                                                    |

---

## 1. Authentication

### 1.1 Account Linking Flow

The extension must be linked to a TACo account before sync features work.

```
┌─────────────────────────────────────────────────────────────────────────┐
│ ACCOUNT LINKING FLOW                                                     │
├─────────────────────────────────────────────────────────────────────────┤
│                                                                         │
│  1. User clicks "Sign In" in extension popup                            │
│                                                                         │
│  2. Extension opens TACo connect page:                                 │
│     https://thoughtfulapp.co/brain-gate/connect                         │
│     ?state={uuid}&callback=moz-extension://.../callback.html          │
│                                                                         │
│  3. TACo checks authentication status:                                  │
│     - If not authenticated: shows login/signup prompt                   │
│     - If authenticated: shows "Connect Extension" button               │
│                                                                         │
│  4. User authenticates (magic link) and/or clicks connect             │
│                                                                         │
│  5. TACo validates subscription (brain_gate or taco_club required)    │
│                                                                         │
│  6. TACo redirects to callback URL with token in fragment:            │
│     moz-extension://.../callback.html#token={jwt}&state={uuid}         │
│                                                                         │
│  7. Extension parses token from URL fragment, validates state,         │
│     stores token in chrome.storage.local                                 │
│                                                                         │
│  8. Extension shows "Connected as user@example.com"                    │
│                                                                         │
└─────────────────────────────────────────────────────────────────────────┘
```

### 1.2 Connect Endpoint

**GET /brain-gate/connect**

Query Parameters:

- `state` (required): UUID for CSRF protection
- `callback` (required): Extension callback URL to redirect to after auth

Response:

- If not authenticated: shows login/signup UI
- If authenticated without subscription: redirects to /pricing?reason=braingate_required
- If authenticated with subscription: redirects to callback with token in fragment

### 1.3 JWT Token Structure

```typescript
interface JWTPayload {
  sub: string; // User ID (e.g., "user_abc123")
  email: string; // User email
  exp: number; // Expiry timestamp (Unix seconds)
  iat: number; // Issued at timestamp
  subscriptions: string[]; // ["brain_gate"] or ["taco_club"] etc.
}
```

### 1.3 Auth Header Format

All API calls must include:

```
Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
```

### 1.4 Token Refresh

The extension should refresh tokens before they expire:

```typescript
// Check if token needs refresh (< 24 hours remaining)
const shouldRefresh = (expiresAt: number): boolean => {
  const hoursRemaining = (expiresAt - Date.now()) / (1000 * 60 * 60);
  return hoursRemaining < 24;
};

// Refresh endpoint
POST /api/auth/refresh
Headers: { Authorization: Bearer <current-token> }
Response: { token: "new-jwt", expiresAt: 1743379200000 }
```

---

## 2. API Endpoints

### 2.1 Request Unlock Code

Generate a 50-character code for settings access.

```typescript
// Request
POST /api/brain-gate/request-deletion-code
Headers: { Authorization: Bearer <token> }
Body: (empty)

// Success Response (200)
interface CodeResponse {
  codeId: string;           // UUID for tracking
  code: string;             // 50-char unlock code
  expiresAt: number;        // Unix timestamp (ms)
  expiresInMinutes: number; // Always 15
}

// Error Responses
403 SUBSCRIPTION_REQUIRED - No active subscription
429 RATE_LIMITED - More than 3 codes in past hour
500 INTERNAL_ERROR - Server error
```

### 2.2 Validate Unlock Code

Verify a code typed by the user.

```typescript
// Request
POST /api/brain-gate/validate-deletion-code
Headers: { Authorization: Bearer <token> }
Body: {
  code: string;    // Exactly 50 characters
  codeId?: string; // Optional - specific code to validate, or "latest"
}

// Success Response (200)
interface ValidateResponse {
  valid: boolean;
  error?: string;  // Present if valid=false
}

// Error Messages (valid=false)
- "No active deletion code found. Request a new one."
- "This code has already been used. Request a new one."
- "Code has expired. Request a new one."
- "Invalid code. Check each character carefully."
- "Code must be exactly 50 characters"
```

### 2.3 Settings Sync (Future)

Push/pull extension settings to server.

```typescript
// Request
POST /api/brain-gate/sync
Headers: { Authorization: Bearer <token> }
Body: {
  action: 'push' | 'pull' | 'full';
  localVersion: number;
  settings?: BrainGateSettings; // Required for push/full
}

// Success Response (200)
interface SyncResponse {
  success: boolean;
  serverVersion: number;
  settings?: BrainGateSettings; // Returned for pull/full
  conflict?: boolean;           // True if server had newer version
}
```

### 2.4 Analytics Upload (Future)

Upload aggregated usage statistics.

```typescript
// Request
POST / api / brain - gate / analytics;
Headers: {
  Authorization: Bearer<token>;
}
Body: {
  period: string; // "2026-03-11"
  stats: {
    blockedAttempts: number;
    puzzlesSolved: number;
    puzzlesAbandoned: number;
    accessGrantedCount: number;
    categoryCounts: Record<string, number>;
  }
}

// Success Response (200)
interface AnalyticsResponse {
  success: boolean;
  streak: number; // Days without accessing blocked content
}
```

---

## 3. Data Models

### 3.1 Extension Storage Schema

```typescript
// Root storage structure in chrome.storage.local
interface ExtensionStorage {
  // Account link (set after successful auth)
  accountLink: AccountLink | null;

  // User configuration
  config: ExtensionConfig;

  // Session state (temporary)
  sessionState: SessionState;

  // Offline queue for analytics
  analyticsQueue: AnalyticsEntry[];
}

interface AccountLink {
  token: string; // JWT
  userId: string;
  email: string;
  subscriptions: string[];
  linkedAt: number; // Timestamp
  expiresAt: number; // Token expiry
}

interface ExtensionConfig {
  version: number; // For sync versioning
  lastSyncedAt: number | null;

  // Category settings
  categories: {
    adult: CategoryConfig;
    social_media: CategoryConfig;
    entertainment: CategoryConfig;
    news: CategoryConfig;
    gaming: CategoryConfig;
    shopping: CategoryConfig;
  };

  // Global settings
  globalEnabled: boolean; // Master on/off
  puzzleDifficulty: 'low' | 'medium' | 'high' | 'max';

  // Premium features
  customBlocklist: string[]; // Additional domains
  customAllowlist: string[]; // Exceptions
  scheduleEnabled: boolean;
  schedule: ScheduleConfig | null;
}

interface CategoryConfig {
  enabled: boolean;
  frictionLevel: 'low' | 'medium' | 'high' | 'max';
}

interface SessionState {
  settingsUnlocked: boolean;
  settingsUnlockExpiry: number | null; // 5 min after valid code
  currentBlockedUrl: string | null;
  puzzleAttempts: number;
}
```

### 3.2 Server Storage Schema (D1)

```sql
-- Already implemented in TACo
CREATE TABLE deletion_codes (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  code_hash TEXT NOT NULL,      -- SHA-256 hash, NOT plaintext
  expires_at INTEGER NOT NULL,  -- Unix timestamp (ms)
  used_at INTEGER,              -- Set when code is validated
  created_at INTEGER NOT NULL
);

-- For future settings sync
CREATE TABLE brain_gate_settings (
  user_id TEXT PRIMARY KEY,
  settings_json TEXT NOT NULL,
  version INTEGER DEFAULT 1,
  updated_at INTEGER NOT NULL
);

-- For future analytics
CREATE TABLE brain_gate_analytics (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  period TEXT NOT NULL,         -- "2026-03-11"
  stats_json TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  UNIQUE(user_id, period)
);
```

---

## 4. Unlock Code Flow

### 4.1 Code Generation (TACo Web App)

```
User clicks "Unlock Settings" in TACo Settings page
         │
         ▼
POST /api/brain-gate/request-deletion-code
         │
         ▼
Server generates 50-char code from charset:
  ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!@#$%^&*
         │
         ▼
Server stores SHA-256(code) in D1, returns plaintext code
         │
         ▼
TACo renders code on <canvas> (non-copyable, no DOM text)
         │
         ▼
User manually types 50 chars into extension
```

### 4.2 Code Validation (Extension)

```typescript
// Extension implementation
async function validateUnlockCode(code: string): Promise<boolean> {
  const accountLink = await getAccountLink();
  if (!accountLink) {
    throw new Error('Not connected to TACo account');
  }

  const response = await fetch(`${API_BASE}/api/brain-gate/validate-deletion-code`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${accountLink.token}`,
    },
    body: JSON.stringify({ code }),
  });

  const result = await response.json();

  if (result.valid) {
    // Unlock settings for 5 minutes
    await chrome.storage.session.set({
      settingsUnlocked: true,
      settingsUnlockExpiry: Date.now() + 5 * 60 * 1000,
    });
    return true;
  }

  throw new Error(result.error || 'Invalid code');
}
```

### 4.3 Settings Access Check

```typescript
// Extension must check before allowing settings changes
async function canAccessSettings(): Promise<boolean> {
  const session = await chrome.storage.session.get(['settingsUnlocked', 'settingsUnlockExpiry']);

  if (!session.settingsUnlocked) return false;
  if (Date.now() > session.settingsUnlockExpiry) {
    // Expired - lock settings
    await chrome.storage.session.set({
      settingsUnlocked: false,
      settingsUnlockExpiry: null,
    });
    return false;
  }

  return true;
}
```

---

## 5. Security Requirements

### 5.1 Code Security

| Requirement                              | Implementation                 |
| ---------------------------------------- | ------------------------------ |
| Code never stored in plaintext on server | SHA-256 hash stored in D1      |
| Code displayed non-copyable              | Canvas rendering, no DOM text  |
| Code single-use                          | `used_at` set after validation |
| Code time-limited                        | 15-minute expiry               |
| Code rate-limited                        | Max 3 per hour per user        |
| Code charset includes symbols            | `!@#$%^&*` to prevent OCR      |

### 5.2 Extension Security

| Requirement                  | Implementation                                      |
| ---------------------------- | --------------------------------------------------- |
| Token stored securely        | `chrome.storage.local` (encrypted by Chrome)        |
| Session state isolated       | `chrome.storage.session` (cleared on browser close) |
| No plaintext secrets in code | All sensitive data via storage API                  |
| HTTPS only                   | Enforce in fetch calls                              |
| Token refresh before expiry  | Check on extension startup                          |

### 5.3 Hash Validation

```typescript
// Extension must hash code before sending (optional optimization)
// Server always re-hashes to verify
async function hashCode(code: string): Promise<string> {
  const encoder = new TextEncoder();
  const data = encoder.encode(code);
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
}
```

---

## 6. Error Handling

### 6.1 HTTP Status Codes

| Code | Meaning               | Extension Action     |
| ---- | --------------------- | -------------------- |
| 200  | Success               | Process response     |
| 400  | Bad request           | Show user error      |
| 401  | Unauthorized          | Clear token, re-auth |
| 403  | Subscription required | Show upgrade prompt  |
| 429  | Rate limited          | Show retry message   |
| 500  | Server error          | Retry with backoff   |
| 503  | Service unavailable   | Retry later          |

### 6.2 Retry Strategy

```typescript
async function fetchWithRetry(
  url: string,
  options: RequestInit,
  maxRetries = 3
): Promise<Response> {
  for (let i = 0; i < maxRetries; i++) {
    try {
      const response = await fetch(url, options);

      // Don't retry client errors
      if (response.status >= 400 && response.status < 500) {
        return response;
      }

      // Retry server errors
      if (response.status >= 500) {
        if (i === maxRetries - 1) return response;
        await sleep(Math.pow(2, i) * 1000); // Exponential backoff
        continue;
      }

      return response;
    } catch (error) {
      if (i === maxRetries - 1) throw error;
      await sleep(Math.pow(2, i) * 1000);
    }
  }
  throw new Error('Max retries exceeded');
}
```

### 6.3 Offline Behavior

| Feature         | Offline Behavior             |
| --------------- | ---------------------------- |
| Blocking        | Works (cached settings)      |
| Puzzles         | Works (generated locally)    |
| Settings change | Blocked (requires online)    |
| Unlock codes    | Blocked (requires server)    |
| Analytics       | Queued, uploaded when online |

---

## 7. Testing

### 7.1 TACo Backend Tests

```typescript
// Location: functions/test/brain-gate.test.ts

describe('BrainGate API', () => {
  describe('POST /request-deletion-code', () => {
    it('generates 50-char code for subscribed user');
    it('returns 403 without subscription');
    it('returns 429 after 3 codes in an hour');
    it('stores hash not plaintext');
  });

  describe('POST /validate-deletion-code', () => {
    it('accepts valid unexpired code');
    it('rejects expired code');
    it('rejects already-used code');
    it('rejects wrong code');
    it('marks code as used after validation');
  });
});
```

### 7.2 Extension Tests

```typescript
// Location: extension/test/sync.test.ts

describe('TACo Sync', () => {
  describe('Account Linking', () => {
    it('stores account link on successful connection');
    it('clears account link on disconnect');
    it('refreshes token before expiry');
  });

  describe('Settings Unlock', () => {
    it('unlocks settings for 5 minutes after valid code');
    it('locks settings after expiry');
    it('blocks settings access without valid code');
  });
});
```

---

## 8. Implementation Status

### 8.1 Version 1.0 (Alpha) - Current

**Implemented in TACo:**

- [x] Account linking (JWT generation)
- [x] `POST /api/brain-gate/request-deletion-code`
- [x] `POST /api/brain-gate/validate-deletion-code`
- [x] D1 schema for deletion_codes
- [x] Rate limiting (3 codes/hour)
- [x] Canvas-based code display (non-copyable)

**Extension Must Implement:**

- [ ] Account linking flow (OAuth-style redirect)
- [ ] Token storage in chrome.storage.local
- [ ] Code validation UI
- [ ] Settings unlock state management
- [ ] 5-minute unlock timer

### 8.2 Version 1.1 (Post-Alpha)

**TACo Will Add:**

- [ ] `POST /api/brain-gate/sync` endpoint
- [ ] D1 schema for brain_gate_settings
- [ ] Version-based conflict resolution

**Extension Will Add:**

- [ ] Settings sync push/pull
- [ ] Offline queue for sync

### 8.3 Version 1.2 (Future)

**TACo Will Add:**

- [ ] `POST /api/brain-gate/analytics` endpoint
- [ ] D1 schema for brain_gate_analytics
- [ ] Dashboard for usage stats

**Extension Will Add:**

- [ ] Analytics collection
- [ ] Offline analytics queue

---

## 9. Environment Configuration

### 9.1 TACo Backend

```bash
# .dev.vars (local development)
JWT_SECRET_TEST=your-dev-secret

# Cloudflare Pages (production)
JWT_SECRET_PROD=<secret>
```

### 9.2 Extension

```typescript
// src/config.ts
export const CONFIG = {
  development: {
    apiBase: 'http://localhost:8788/api',
    tacoAppUrl: 'http://localhost:5173',
  },
  production: {
    apiBase: 'https://www.thoughtfulapp.co/api',
    tacoAppUrl: 'https://www.thoughtfulapp.co',
  },
} as const;

export const getConfig = () => {
  return process.env.NODE_ENV === 'production' ? CONFIG.production : CONFIG.development;
};
```

---

## 10. Changelog

| Version | Date       | Changes                                    |
| ------- | ---------- | ------------------------------------------ |
| 1.0.0   | March 2026 | Initial contract - unlock codes, auth flow |

---

## Related Files

**TACo Repo:**
| File | Purpose |
|------|---------|
| `docs/core/SYNC_ARCHITECTURE.md` | General sync patterns |
| `docs/braingate/VISION.md` | BrainGate philosophy |
| `docs/braingate/DATA_MODEL.md` | Entity definitions |
| `functions/api/brain-gate/request-deletion-code.ts` | Code generation API |
| `functions/api/brain-gate/validate-deletion-code.ts` | Code validation API |
| `migrations/0006_brain_gate_schema.sql` | D1 schema |
| `src/components/brain-gate/BrainGateSettingsPage.tsx` | Canvas code display |

**Extension Repo (suggested structure):**
| File | Purpose |
|------|---------|
| `src/services/taco-api.ts` | API client |
| `src/services/auth.ts` | Token management |
| `src/storage/account.ts` | AccountLink storage |
| `src/storage/config.ts` | ExtensionConfig storage |
| `src/storage/session.ts` | SessionState storage |
| `src/ui/unlock-code-input.ts` | Code entry UI |
