# BrainGate Data Model & Entity Relations

**Single Source of Truth for all data structures in the BrainGate browser extension**

Last Updated: March 2026

---

## Storage Architecture

BrainGate uses multiple storage mechanisms depending on data sensitivity and sync requirements.

### Storage Layers

| Layer                 | Technology               | Purpose                                | Synced |
| --------------------- | ------------------------ | -------------------------------------- | ------ |
| **Extension Storage** | `chrome.storage.local`   | Settings, categories, session state    | Yes    |
| **Session Storage**   | `chrome.storage.session` | Temporary unlock state, active timers  | No     |
| **TACo Cloud**        | D1 Database              | Account link, sync state, unlock codes | Yes    |
| **Web App**           | localStorage             | Auth tokens, UI preferences            | No     |

---

## Entity Relationship Diagram

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                         BROWSER EXTENSION STORAGE                            │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                             │
│  ┌────────────────────┐       ┌────────────────────┐                       │
│  │  ExtensionConfig   │       │  CategorySettings  │                       │
│  │   (core settings)  │──────►│   (per category)   │                       │
│  └─────────┬──────────┘       └────────────────────┘                       │
│            │                                                                │
│            │ contains                                                       │
│            ▼                                                                │
│  ┌────────────────────┐       ┌────────────────────┐                       │
│  │   AccountLink      │       │   BlockedAttempt   │                       │
│  │  (TACo connection) │       │    (usage log)     │                       │
│  └────────────────────┘       └────────────────────┘                       │
│                                                                             │
│  ┌────────────────────┐       ┌────────────────────┐                       │
│  │   ActiveSession    │       │   PuzzleState      │                       │
│  │  (temp access)     │       │  (current puzzle)  │                       │
│  └────────────────────┘       └────────────────────┘                       │
│                                                                             │
└─────────────────────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────────────────────┐
│                            TACO CLOUD (D1)                                   │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                             │
│  ┌────────────────────┐       ┌────────────────────┐                       │
│  │  brain_gate_users  │──────►│brain_gate_settings │                       │
│  │   (account link)   │  1:1  │  (synced config)   │                       │
│  └─────────┬──────────┘       └────────────────────┘                       │
│            │                                                                │
│            │ 1:N                                                            │
│            ▼                                                                │
│  ┌────────────────────┐       ┌────────────────────┐                       │
│  │brain_gate_codes    │       │brain_gate_analytics│                       │
│  │  (unlock codes)    │       │  (usage stats)     │                       │
│  └────────────────────┘       └────────────────────┘                       │
│                                                                             │
└─────────────────────────────────────────────────────────────────────────────┘
```

---

## Primary Entities

### 1. ExtensionConfig

**Storage:** `chrome.storage.local['braingate_config']`

Core extension configuration synced across devices.

```typescript
interface ExtensionConfig {
  // Version & Identity
  version: string; // Schema version for migrations
  installId: string; // Unique installation identifier
  installedAt: string; // ISO timestamp

  // Account Link
  accountLink?: AccountLink;

  // Global Settings
  enabled: boolean; // Master on/off switch
  defaultDifficulty: DifficultyLevel;
  accessWindowMinutes: number; // How long access lasts after puzzle (default: 5)

  // Category Settings
  categories: Record<CategoryId, CategorySettings>;

  // UI Preferences
  showBlockedCount: boolean;
  showStreakBadge: boolean;
  theme: 'dark' | 'light' | 'system';

  // Sync Metadata
  lastSyncAt?: string;
  syncVersion: number;
}

type DifficultyLevel = 'low' | 'medium' | 'high' | 'maximum';

type CategoryId = 'adult' | 'social_media' | 'entertainment' | 'news' | 'gaming' | 'shopping';
```

---

### 2. CategorySettings

**Storage:** Part of `ExtensionConfig.categories`

Per-category blocking configuration.

```typescript
interface CategorySettings {
  id: CategoryId;
  enabled: boolean;
  difficulty: DifficultyLevel;

  // Schedule (optional)
  schedule?: {
    enabled: boolean;
    // Block only during these hours (24h format)
    blockDuring?: { start: string; end: string }[];
    // Or allow only during these hours
    allowDuring?: { start: string; end: string }[];
    // Days of week (0=Sunday)
    daysOfWeek: number[];
  };

  // Custom domain overrides
  customDomains?: {
    alwaysBlock: string[]; // Additional domains to block
    neverBlock: string[]; // Whitelist within category
  };

  // Premium: Test prep mode
  testPrepMode?: {
    enabled: boolean;
    examType: 'sat' | 'act' | 'lsat' | 'gmat' | 'mcat' | 'general';
  };
}
```

**Default Categories:**

| Category        | Default Enabled | Default Difficulty |
| --------------- | --------------- | ------------------ |
| `adult`         | Yes             | High               |
| `social_media`  | Yes             | Medium             |
| `entertainment` | Yes             | Low                |
| `news`          | No              | Low                |
| `gaming`        | No              | Medium             |
| `shopping`      | No              | Low                |

---

### 3. AccountLink

**Storage:** Part of `ExtensionConfig.accountLink`

Connection to TACo account for sync and premium features.

```typescript
interface AccountLink {
  userId: string; // TACo user ID
  email: string; // Display email
  linkedAt: string; // ISO timestamp

  // Subscription Status
  subscription: {
    type: 'free' | 'monthly' | 'annual' | 'taco_club' | 'lifetime';
    expiresAt?: string;
    hasPremiumTestPrep: boolean;
  };

  // Sync State
  lastSyncAt?: string;
  syncToken?: string; // For authenticated sync requests
}
```

---

### 4. BlockedAttempt

**Storage:** `chrome.storage.local['braingate_attempts']` (array, rolling 30-day window)

Log of blocked site attempts for analytics.

```typescript
interface BlockedAttempt {
  id: string;
  timestamp: string; // ISO timestamp

  // What was blocked
  category: CategoryId;
  domain: string;
  url: string; // Full URL (stored locally only, not synced)

  // User response
  outcome: 'abandoned' | 'solved' | 'timed_out';
  puzzleType?: string;
  solveTimeMs?: number;

  // Context
  accessGranted: boolean;
  accessDurationMs?: number;
}
```

**Privacy Note:** Full URLs are stored locally only. Only aggregate statistics (category, outcome counts) are synced to cloud for analytics.

---

### 5. ActiveSession

**Storage:** `chrome.storage.session['braingate_session']`

Temporary access state (cleared on browser restart).

```typescript
interface ActiveSession {
  // Current access grants
  accessGrants: AccessGrant[];

  // Settings unlock state
  settingsUnlocked: boolean;
  settingsUnlockExpiresAt?: string;

  // Active puzzle (if user is solving)
  currentPuzzle?: PuzzleState;
}

interface AccessGrant {
  category: CategoryId;
  domain: string;
  grantedAt: string;
  expiresAt: string;
}

interface PuzzleState {
  id: string;
  type: 'math' | 'typing' | 'sequence' | 'test_prep';
  difficulty: DifficultyLevel;
  question: string;
  answer: string; // Hashed, not plaintext
  startedAt: string;
  attempts: number;
  maxAttempts: number;
}
```

---

### 6. UnlockCode (Cloud)

**Storage:** D1 `brain_gate_codes` table

Server-side unlock code management.

```typescript
interface UnlockCode {
  id: string; // Primary key
  userId: string; // FK to users table

  // Code data
  code: string; // 50-character unlock code
  codeHash: string; // SHA-256 for verification

  // Lifecycle
  createdAt: number; // Unix timestamp
  expiresAt: number; // Unix timestamp (15 min from creation)
  usedAt?: number; // When code was successfully used

  // Rate limiting
  requestIp?: string; // For rate limiting
}
```

**SQL Schema:**

```sql
CREATE TABLE brain_gate_codes (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  code TEXT NOT NULL,
  code_hash TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL,
  used_at INTEGER,
  request_ip TEXT,

  FOREIGN KEY (user_id) REFERENCES users(id)
);

CREATE INDEX idx_bg_codes_user ON brain_gate_codes(user_id);
CREATE INDEX idx_bg_codes_hash ON brain_gate_codes(code_hash);
```

---

### 7. SyncedSettings (Cloud)

**Storage:** D1 `brain_gate_settings` table

Cloud-stored settings for cross-device sync.

```typescript
interface SyncedSettings {
  userId: string; // Primary key

  // Synced config (JSON blob)
  config: {
    enabled: boolean;
    defaultDifficulty: DifficultyLevel;
    accessWindowMinutes: number;
    categories: Record<CategoryId, CategorySettings>;
  };

  // Sync metadata
  version: number;
  updatedAt: number;
}
```

---

### 8. Analytics (Cloud)

**Storage:** D1 `brain_gate_analytics` table

Daily aggregated usage statistics synced from the extension.

```typescript
interface AnalyticsRecord {
  id: string;
  userId: string;
  deviceId: string;
  date: string; // YYYY-MM-DD

  // Core stats
  sitesBlocked: number;
  puzzlesSolved: number;
  puzzlesFailed: number;
  timeSavedMs: number;

  // Category breakdown
  pornBlocks: number;
  socialBlocks: number;
  entertainmentBlocks: number;

  // Engagement
  fatigueEvents: number;
  accessGranted: number;

  // Metadata
  syncedAt: number;
  createdAt: number;
  updatedAt: number;
}
```

**See:** `functions/api/brain-gate/analytics/sync.ts` for sync endpoint

---

### 9. Streaks (Cloud)

**Storage:** D1 `brain_gate_streaks` table

```typescript
interface StreakRecord {
  userId: string; // Primary key
  currentStreak: number;
  longestStreak: number;
  lastActiveDate: string; // YYYY-MM-DD
  updatedAt: number;
}
```

---

### 10. TopDomains (Cloud)

**Storage:** D1 `brain_gate_top_domains` table

Daily per-domain block counts for analytics.

```typescript
interface TopDomainRecord {
  id: string;
  userId: string;
  deviceId: string;
  domain: string;
  category: string;
  blockCount: number;
  lastBlockedAt: number;
  date: string; // YYYY-MM-DD
  syncedAt: number;
}
```

---

## Storage Keys Reference

### Extension Storage (`chrome.storage.local`)

| Key                  | Type             | Contents                     |
| -------------------- | ---------------- | ---------------------------- |
| `braingate_config`   | ExtensionConfig  | Core settings and categories |
| `braingate_attempts` | BlockedAttempt[] | Rolling 30-day attempt log   |
| `braingate_stats`    | object           | Aggregated analytics         |
| `braingate_streak`   | object           | Current streak data          |

### Session Storage (`chrome.storage.session`)

| Key                 | Type          | Contents                    |
| ------------------- | ------------- | --------------------------- |
| `braingate_session` | ActiveSession | Temporary access grants     |
| `braingate_puzzle`  | PuzzleState   | Current puzzle being solved |

### TACo Cloud (D1 Tables)

| Table                    | Purpose                      |
| ------------------------ | ---------------------------- |
| `brain_gate_codes`       | Unlock codes with expiry     |
| `brain_gate_settings`    | Synced user settings         |
| `brain_gate_analytics`   | Daily usage stats per device |
| `brain_gate_streaks`     | Streak tracking              |
| `brain_gate_top_domains` | Domain block frequency       |

---

## Data Flow Examples

### Example 1: Blocking a Site

```
1. User navigates to twitter.com
2. Content script checks URL against category rules
3. Matches 'social_media' category (enabled, medium difficulty)
4. Content script injects block page
5. Block page generates puzzle based on difficulty
6. PuzzleState stored in session storage
7. BlockedAttempt logged (outcome: pending)
```

### Example 2: Solving Puzzle

```
1. User enters answer in block page
2. Answer validated against PuzzleState.answer (hashed)
3. If correct:
   a. AccessGrant created in ActiveSession
   b. BlockedAttempt updated (outcome: solved)
   c. User redirected to original URL
4. If incorrect:
   a. attempts incremented
   b. If attempts >= maxAttempts: timeout, new puzzle
```

### Example 3: Requesting Unlock Code

```
1. User visits /brain-gate/settings on TACo web
2. Frontend calls POST /api/brain-gate/request-deletion-code
3. Server verifies auth and subscription status
4. Generates 50-char cryptographic code
5. Stores UnlockCode in D1 (expires in 15 min)
6. Returns code (rendered on canvas, non-copyable)
7. User manually types code into extension
8. Extension calls POST /api/brain-gate/validate-code
9. Server marks code as used, returns success
10. Extension sets settingsUnlocked=true for 5 minutes
```

### Example 4: Settings Sync

```
1. User changes category settings in extension
2. Extension updates local ExtensionConfig
3. If account linked:
   a. Increment syncVersion
   b. POST /api/brain-gate/sync with new config
   c. Server updates brain_gate_settings
4. On other devices:
   a. Extension polls /api/brain-gate/sync periodically
   b. If server version > local version, pull changes
   c. Merge settings (server wins on conflict)
```

---

## Migration Considerations

### Extension Updates

When extension version changes:

1. Check `ExtensionConfig.version`
2. If older, run migration function
3. Update version field
4. Re-sync to cloud

### Schema Migrations

```typescript
const migrations = {
  '1.0.0_to_1.1.0': (config: ExtensionConfig) => {
    // Add new field with default
    config.accessWindowMinutes = config.accessWindowMinutes ?? 5;
    return config;
  },
  '1.1.0_to_1.2.0': (config: ExtensionConfig) => {
    // Rename category
    if (config.categories['porn']) {
      config.categories['adult'] = config.categories['porn'];
      delete config.categories['porn'];
    }
    return config;
  },
};
```

---

## Privacy & Security

### Data Never Synced

- Full URLs (only domains synced for analytics)
- Puzzle answers in plaintext
- IP addresses beyond rate limiting
- Browser history integration

### Data Encrypted

- Unlock codes (hashed for verification)
- Sync tokens (encrypted in transit)

### Data Retention

- Local attempts log: 30 days rolling
- Cloud analytics: Aggregated, no PII
- Unlock codes: Deleted after use or expiry

---

## See Also

- **VISION.md** - BrainGate philosophy and goals
- **SYNC_INTEGRATION.md** - Detailed sync protocol
- **AGENTS.md** - AI agent instructions
