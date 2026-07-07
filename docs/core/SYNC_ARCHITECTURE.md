# TACo Sync Architecture

**Status:** Implemented
**Backend:** Cloudflare R2 + Workers
**Apps:** Tenure, Tempo

---

## v1.2.0 Amendment (Top of Doc)

As of v1.2.0, this architecture is a **hybrid** — not the pure-localStorage model the rest of this document describes. Specifically:

1. **`SyncManager<T>` callbacks are now async.** `GetDataCallback<T>` and `SetDataCallback<T>` accept `MaybePromise<T>` so data providers can return either a sync value (localStorage) or a Promise (IndexedDB). All six internal callsites await the callback result. This was a contained internal change — public hook APIs (`useTenureSync`, `useTempoSync`) are unchanged.

2. **Beacon path (`pushWithBeacon` during `beforeunload`) uses an in-memory snapshot** (`SyncManager._lastSnapshot`) refreshed after every successful push/pull. Avoids awaiting IDB during unload, which is unsafe.

3. **Tenure Prepare data (5 keys) moved to IndexedDB.** `tenure-sync.ts` reads/writes the `tenure:prepare:data` IDB store via `createEncryptedIdbStore()` (transparent field-level encryption). All other Tenure keys and all Tempo data remain in localStorage.

4. **Cross-tab propagation for IDB-backed data uses BroadcastChannel.** IDB writes do not fire native `storage` events; the `taco-sync-tenure` channel carries `DATA_CHANGED` messages to other tabs, which then re-read IDB into their reactive stores.

5. **`isLocalDataEmpty()` is async.** All three callsites (checkAndSync, push conflict handler, resolveConflict) await it. The TOCTOU risk is analyzed in `docs/core/IDB_MIGRATION_PLAN_v1.2.0.md` §4.3 and is not a data-loss vector.

Subsequent releases (v1.2.3+) will migrate additional domains (Pipeline, Prosper, Discover, Apply, then Tempo) to IDB following the same async-provider pattern.

**See:** `docs/core/archive/IDB_MIGRATION_PLAN_v1.2.0.md` — full design.
**See:** `docs/product/releases/archive/RELEASE_v1.2.0.md` — release notes and user-facing changes.
**See:** `src/lib/storage/encrypted-idb.ts` — encryption wrapper.
**See:** `src/lib/storage/migrate-prepare-to-idb.ts` — forward migration.

The rest of this document describes the pre-v1.2.0 localStorage-only architecture. It remains accurate for the 16 Tenure keys and all Tempo keys still on localStorage. A full rewrite to reflect the hybrid model is planned for a later release once more domains migrate.

---

## Overview

TACo uses a custom-built, local-first sync engine for multi-device synchronization. All user data lives primarily in the browser's localStorage. Cloud sync is an optional premium feature that enables the same data to flow between devices.

### Design Principles

1. **Local-first** - The device is the source of truth. Cloud is a relay, not the primary store.
2. **Single-player sync** - Users sync their own data between devices, not collaborate (yet).
3. **Promise-driven** - Discrete user actions push immediately. No artificial delays for things like creating a task or completing a timebox.
4. **Cheap at scale** - R2 storage + Workers functions. No databases, no WebSockets, no long-lived connections.
5. **Zero dependencies** - Pure `fetch` + `BroadcastChannel` + `localStorage`. No sync libraries.
6. **No loader UX for local reads** - Because data is local-first, UI components must render cached state immediately. Spinners and skeletons are reserved for actual network or AI operations. See `AGENTS.md` §3 (Local-First UX).

### Why Not Off-the-Shelf?

| Solution        | Why We Didn't Use It                                                                      |
| --------------- | ----------------------------------------------------------------------------------------- |
| Evolu           | End-to-end encryption complexity we don't need yet. CRDT overhead for single-player sync. |
| Zero (Rocicorp) | Requires server infrastructure. Too heavy for our use case.                               |
| PGlite          | 3MB+ bundle. Doesn't solve sync - still needs a sync layer on top.                        |
| Replicache      | Paid service. Lock-in.                                                                    |

Our sync payload is a full JSON snapshot per app (<1MB typically). At our scale, the simplicity of "push entire state, pull entire state, version check" beats the complexity of incremental sync.

---

## Architecture

```
┌──────────────────────────────────────────────────────────────────────┐
│                        Client (Browser Tab)                          │
│                                                                      │
│  ┌──────────────┐    ┌──────────────┐    ┌──────────────┐           │
│  │ Tenure Store │    │ Tempo Store  │    │ localStorage │           │
│  └──────┬───────┘    └──────┬───────┘    └──────────────┘           │
│         │                   │                                        │
│         ▼                   ▼                                        │
│  ┌─────────────────────────────────────────────────────────┐        │
│  │              SyncManager (per app)                       │        │
│  │                                                          │        │
│  │  Immediate push ─── Discrete actions (create/delete/etc) │        │
│  │  Debounced push ─── Reactive effects (store watchers)    │        │
│  │  Push on blur ───── Tab loses focus / page unload        │        │
│  │  Pull on focus ──── Tab gains focus                      │        │
│  │  Poll every 5s ──── Cross-device change detection        │        │
│  │                                                          │        │
│  │  BroadcastChannel ─ Instant same-device cross-tab sync   │        │
│  └──────────────────────────┬──────────────────────────────┘        │
└──────────────────────────────┼───────────────────────────────────────┘
                               │
          BroadcastChannel     │    authFetch
        (same device only)     │    (cross device)
                               │
               ┌───────────────┼───────────────────┐
               │               ▼                   │
               │    Cloudflare Workers API         │
               │                                    │
               │  POST /api/sync/{app}/push         │
               │  GET  /api/sync/{app}/pull         │
               │  GET  /api/sync/{app}/meta         │
               └───────────────┬───────────────────┘
                               │
                               ▼
               ┌───────────────────────────────────┐
               │       Cloudflare R2 Storage        │
               │                                    │
               │  sync/{userId}/{app}/              │
               │    ├── current.json                │
               │    ├── meta.json                   │
               │    └── history/{version}.json      │
               └───────────────────────────────────┘
```

---

## Two Push Strategies

The sync engine distinguishes between two types of data changes:

### Immediate Push (`pushImmediately`)

For **discrete user actions** where the user expects near-instant sync. These are explicit, promise-driven operations:

- Create / update / delete a task
- Complete a timebox
- Move an entry to Frog
- Save a ledger entry
- Save a debrief
- Change settings or profile

**Behavior:** Cancels any pending debounce timer, coalesces rapid-fire actions within a 500ms window (`COALESCE_MS`), then pushes to server. Other tabs are notified immediately via BroadcastChannel (no wait). If a push is already in-flight, retries after 2 seconds (`IMMEDIATE_RETRY_MS`). This means creating 5 tasks in quick succession results in 1 push instead of 5.

**MANDATORY:** Every function that writes user data as the result of a discrete user action (completing a questionnaire, saving a profile, creating a task, etc.) MUST call `notifyXxxDataChanged(true)` so the sync engine routes the change through `pushImmediately`. Using the default debounced path for user actions is a data-loss bug because the 30-second window allows another device to push stale data first.

### Debounced Push (`schedulePush`)

For **reactive store effects** that fire on every state change, including during pulls and initial loads. Using immediate push here would cause feedback loops:

1. Pull writes to localStorage
2. Reactive effect detects change
3. Effect calls notify → pushes immediately
4. Push increments version
5. Next poll detects newer version → pulls again
6. Infinite loop

**Behavior:** Waits 30 seconds after the last change before pushing. BroadcastChannel still notifies other tabs immediately (instant same-device sync even with debounced server push).

### Which Strategy Is Used Where

| Service / Store                    | Strategy  | Why                                                                                                     |
| ---------------------------------- | --------- | ------------------------------------------------------------------------------------------------------- |
| `ledger.service.ts`                | Immediate | Direct service call after discrete save                                                                 |
| `sessionStorage.ts`                | Immediate | Session save/delete/clear are discrete. Timer state pushes only on start/stop/complete, NOT every tick. |
| `queue.service.ts`                 | Immediate | Task CRUD is discrete                                                                                   |
| `tempo-profile.service.ts`         | Immediate | Profile save/reset is discrete                                                                          |
| `assessment-store.ts`              | Immediate | Assessment save/reset is discrete                                                                       |
| `tempo-settings.service.ts`        | Immediate | Settings save/reset is discrete                                                                         |
| `debrief-storage.service.ts`       | Immediate | Debrief save/delete is discrete                                                                         |
| `your-tempo-storage.service.ts`    | Immediate | Your Tempo save is discrete                                                                             |
| `pipeline/store.ts` (createEffect) | Debounced | Reactive watcher, fires on pull                                                                         |
| `prepare/store.ts` (createEffect)  | Debounced | Reactive watcher, fires on pull                                                                         |
| `prosper/store.ts` (createEffect)  | Debounced | Reactive watcher, fires on pull                                                                         |

---

## BroadcastChannel (Same-Device Cross-Tab Sync)

When a user has multiple tabs open on the same device (or the same browser on the same machine), they share localStorage. The `BroadcastChannel` API enables **instant** cross-tab sync without any server calls:

```
Tab A saves data → writes to localStorage → broadcasts LOCAL_DATA_CHANGED
                                                    │
Tab B receives broadcast → re-reads from localStorage → updates reactive stores
Tab C receives broadcast → re-reads from localStorage → updates reactive stores
```

### How It Works

1. Each `SyncManager` instance creates a `BroadcastChannel('taco-sync-{app}')`.
2. Each tab gets a unique, ephemeral `tabId` (not stored - per-instance only).
3. After any local save (both `schedulePush` and `pushImmediately`), the manager broadcasts `{ type: 'LOCAL_DATA_CHANGED', tabId }`.
4. Other tabs receive the message, ignore their own broadcasts (via tabId), and call `setData(getData())` to refresh reactive stores.
5. After a successful `pull()`, the manager also broadcasts so other tabs pick up server data without each tab pulling independently.

### Cost

**Free.** BroadcastChannel is a browser API with zero network overhead. It only works same-device, so cross-device sync still goes through R2.

---

## Sync Flow

### Push Flow (Client → Server)

```
1. Data mutation happens (user creates task, completes timebox, etc.)
2. Service/store saves to localStorage
3. Calls notifyTempoDataChanged(true) or notifyTenureDataChanged(true)
4. SyncManager:
   a. Marks pendingChanges = true
   b. Broadcasts to other tabs via BroadcastChannel (instant)
   c. If immediate: pushes to server now
      If debounced: starts/resets 30s timer
5. push() executes:
   a. Collects all data from localStorage via getData()
   b. POST /api/sync/{app}/push with:
      - data: full localStorage snapshot
      - localVersion: client's version number
      - deviceId: unique device identifier
   c. Server checks version:
      - If server version > client version: returns 409 CONFLICT
      - Otherwise: stores data in R2, increments version, returns new version
6. Client updates local meta (version, lastSyncedAt)
```

### Pull Flow (Server → Client)

```
1. Triggered by:
   - App init (SyncManager.init())
   - Tab gaining focus (visibilitychange)
   - Poll timer (every 5 seconds)
2. GET /api/sync/{app}/meta → check server version
3. If server version > local version:
   a. GET /api/sync/{app}/pull
   b. Apply data to localStorage via setData()
   c. Dispatch StorageEvent for reactive store updates
   d. Broadcast to other tabs via BroadcastChannel
   e. Update local meta
4. If local has pending changes:
   a. Push local data to server
5. Otherwise: idle
```

### Conflict Resolution

Conflicts (409) are handled with **automatic retry** before involving the user:

```
1. Server returns 409 CONFLICT when push has stale version
2. SyncManager auto-retries (up to MAX_CONFLICT_RETRIES = 3):
   a. Updates local version number to match the server's version
   b. Re-pushes the LOCAL data with the updated version (force-push)
   c. If push succeeds → conflict resolved silently, user never sees modal
   d. If push fails again → increments retry counter, go to (a)
3. After 3 failed retries, falls back to manual resolution:
   a. SyncManager sets status to 'conflict'
   b. UI shows SyncConflictModal with:
      - Local version timestamp and device
      - Server version timestamp and device
   c. User chooses:
      - "Keep My Changes" → Force push with server's version number
      - "Use Server Data" → Pull server data, discard local changes
4. Sync resumes normally
```

The auto-retry handles the common single-user, multi-device scenario where one device simply has a stale version. Because this is a single-user sync system, the device that most recently received a user edit almost always has the intended latest state. The retry therefore force-pushes local data rather than pulling server data first, which prevents another device's stale or empty snapshot from silently overwriting local user edits (the root cause of the RIASEC questionnaire data-loss bug). Manual resolution is reserved for the rare case where rapid concurrent edits on two different devices create a genuine conflict that cannot be auto-resolved.

**Limitation:** Conflict resolution is whole-document. No field-level merge. If two devices edit different entries, one set of changes may be lost depending on user's choice.

---

## Timing & Latency

### Same-Device (Multiple Tabs)

| Scenario                            | Latency            | Mechanism        |
| ----------------------------------- | ------------------ | ---------------- |
| Tab A saves, Tab B sees it          | **Instant** (~1ms) | BroadcastChannel |
| Tab A completes task, Tab B sees it | **Instant** (~1ms) | BroadcastChannel |

### Cross-Device

| Scenario                                 | Latency       | Mechanism                                     |
| ---------------------------------------- | ------------- | --------------------------------------------- |
| Discrete action (create, complete, move) | **~1-2s**     | Immediate push + next 5s poll on other device |
| Reactive change (store watcher)          | **~30s + 5s** | 30s debounce + 5s poll                        |
| Tab switch on other device               | **~1-2s**     | Immediate push + pull-on-focus                |
| Timer start/stop/complete                | **~1-5s**     | Immediate push on state change + 5s poll      |

### Cost at Scale

| Metric                                       | Value                                                             |
| -------------------------------------------- | ----------------------------------------------------------------- |
| R2 storage per user                          | <1MB (JSON snapshots)                                             |
| R2 cost                                      | $0.015/GB/month                                                   |
| API calls per active user-hour               | ~720 (5s poll) when active; ~120-240 when idle (adaptive polling) |
| R2 read cost                                 | $0.36/million reads                                               |
| R2 write cost                                | $4.50/million writes                                              |
| Workers cost                                 | $0.50/million requests (after 100k/day free)                      |
| **Estimated cost per 1000 user-hours/month** | **~$3.00**                                                        |

> **Note:** Poll interval was reduced from 15s to 5s to improve cross-device latency. The cost increase is marginal because meta checks are lightweight GET requests (no R2 reads unless version changed). Most polls result in a no-op when versions match.

### Adaptive Polling

To minimize unnecessary API requests, the sync system adjusts polling frequency based on user activity and tab visibility:

| Activity State | Poll Interval | Trigger                                |
| -------------- | ------------- | -------------------------------------- |
| **Active**     | 5 seconds     | User interacted within last 60 seconds |
| **Idle**       | 15 seconds    | No interaction for 1-5 minutes         |
| **Very Idle**  | 30 seconds    | No interaction for 5+ minutes          |
| **Hidden**     | 60 seconds    | Tab is not visible                     |

**Activity events tracked:** `mousemove`, `keydown`, `click`, `scroll`, `touchstart`

**Behavior:**

- When user becomes active again (any interaction), polling immediately returns to 5-second intervals
- When tab regains focus, polling resets to active state and triggers an immediate sync check
- Activity tracking is throttled (1 event/second max) to avoid performance impact

**Cost savings:** Reduces Workers requests by 50-70% for users who leave tabs open but aren't actively using them.

**Configuration:** Poll intervals are defined in `SyncManager.ts`:

```typescript
const POLL_INTERVALS = {
  active: 5000, // 5s - user is actively working
  idle: 15000, // 15s - no interaction for 1-5 minutes
  veryIdle: 30000, // 30s - no interaction for 5+ minutes
  hidden: 60000, // 60s - tab is hidden
} as const;
```

### Client-Side Version Caching

After a successful push or pull, the client caches the sync completion timestamp. During the next poll cycle, if all conditions are met, the meta fetch is skipped entirely:

1. Local version matches server version (no known remote changes)
2. No pending local changes
3. Last sync completed within `VERSION_CACHE_TTL_MS` (10 seconds)

This eliminates ~50% of meta polls during active single-device use, since most polls would return "no changes" anyway.

**Invalidation:** The cache is cleared when:

- Tab regains focus (another device may have pushed changes while hidden)
- A push or pull completes (resets the timer)
- Pending changes are detected

**See:** `SyncManager.ts` - `checkAndSync()` method

### Edge Caching (Server-Side)

The `/api/sync/{app}/meta` endpoints use Cloudflare's Cache API to cache responses at the edge for 3 seconds per user. This deduplicates burst requests from multiple tabs or rapid polls.

**Cache key:** `{origin}/api/sync/{app}/meta?userId={userId}`
**TTL:** 3 seconds (`SYNC_META_CACHE_TTL`)
**Invalidation:** Push endpoints call `cache.delete()` after successful writes

**See:** `functions/lib/sync-helpers.ts` - `getSyncMetaCacheKey()`, `SYNC_META_CACHE_TTL`

---

## Subscription Gating

Sync requires an active subscription. Checked via `src/lib/feature-gates.ts`:

```typescript
canUseTenureSync(): { allowed: boolean; reason?: string }
canUseTempoSync(): { allowed: boolean; reason?: string }
```

**Valid subscriptions:**

- `sync` - Unified sync for all TACo apps ($5/mo or $50/yr)
- `taco_club` - Includes everything (sync is free with TACo Club)

> **Note:** There is no per-app sync. The `sync` subscription covers all current and future TACo apps (Tenure, Tempo, BrainGate, Nurture, etc.).

---

## Storage Keys

### Tenure (synced via `tenure-sync.ts`)

| Key                                | Data                |
| ---------------------------------- | ------------------- |
| `tenure_prospect_applications`     | Job applications    |
| `tenure_prospect_profile`          | User profile        |
| `tenure_prospect_settings`         | App settings        |
| `tenure_prepare_master_resume`     | Master resume       |
| `tenure_prepare_variants`          | Resume variants     |
| `tenure_prepare_wizard`            | Wizard state        |
| `tenure_prepare_mutation_history`  | AI mutation history |
| `tenure_prosper_salary_history`    | Salary entries      |
| `tenure_prosper_check_ins`         | Career check-ins    |
| `tenure_prosper_accomplishments`   | Accomplishments     |
| `tenure_prosper_employment_state`  | Employment state    |
| `tenure_prosper_review_cycles`     | Review cycles       |
| `tenure_prosper_self_reviews`      | Self reviews        |
| `tenure_prosper_external_feedback` | External feedback   |
| `tenure_prosper_accolades`         | Accolades           |
| `tenure_discover_answers`          | RIASEC answers      |
| `tenure_feature_flags`             | Feature flags       |

### Tempo (synced via `tempo-sync.ts`)

| Key                         | Data                                              |
| --------------------------- | ------------------------------------------------- |
| `session-{date}`            | Session data (prefix-based), includes timer state |
| `tempo_queue_tasks`         | Queue tasks                                       |
| `tempo_queue_settings`      | Queue settings                                    |
| `tempo_tasks`               | Legacy tasks (deprecated)                         |
| `torodoro-session-debriefs` | Debrief data                                      |
| `tempo_ledger`              | Ledger entries, relations, comments               |
| `tempo_user_profile`        | Work mode, focus settings, notification prefs     |
| `tempo_app_settings`        | AI config, default tab, task defaults             |
| `tempo_your_tempo`          | Debriefs, analytics, reports                      |

---

## File Structure

```
src/lib/sync/
├── types.ts           # Type definitions (SyncState, SyncManagerOptions, etc.)
├── SyncManager.ts     # Core sync engine class
├── tenure-sync.ts     # Tenure data collection, setData/getData, singleton
├── tempo-sync.ts      # Tempo data collection, setData/getData, singleton
└── index.ts           # Re-exports

src/components/common/sync/
├── SyncStatusIndicator.tsx  # Status badge (idle, syncing, error, offline)
├── SyncConflictModal.tsx    # Conflict resolution modal
└── index.ts
```

### SyncManager API

```typescript
// Configuration constants
const IMMEDIATE_RETRY_MS = 2000; // Retry delay when push is in-flight
const COALESCE_MS = 500; // Micro-batch window for rapid-fire immediate pushes
const MAX_CONFLICT_RETRIES = 3; // Auto-retries on 409 before showing modal
const DEFAULT_POLL_INTERVAL = 5000; // 5s cross-device polling
const DEFAULT_DEBOUNCE = 30000; // 30s debounce for reactive effects

class SyncManager<T> {
  // Lifecycle
  init(): Promise<void>; // Check server, pull if needed, start polling
  destroy(): void; // Clean up timers, channels, event listeners

  // Push strategies
  schedulePush(): void; // Debounced (30s) - for reactive effects
  pushImmediately(): void; // Instant - for discrete user actions (2s retry if in-flight)
  forcePush(): void; // Immediate with keepalive - for tab close
  push(): Promise<void>; // Raw push to server (auto-retries on 409)

  // Pull
  pull(): Promise<void>; // Fetch from server, validate via Zod, apply to localStorage

  // Conflict resolution
  resolveConflict(choice: 'local' | 'remote'): Promise<void>;

  // State
  getState(): SyncState;
  onStatusChange(listener): () => void; // Returns unsubscribe function
}
```

### Notify Functions

```typescript
// Tempo - used by service files
notifyTempoDataChanged(immediate?: boolean): void
// immediate = true  → pushImmediately() (DEFAULT — for all user-initiated writes)
// immediate = false → schedulePush()     (explicit opt-out for reactive effects only)

// Tenure - same pattern
notifyTenureDataChanged(immediate?: boolean): void
```

### SolidJS Hooks

```typescript
// Reactive sync state for components
const { state, isEnabled, syncNow, resolveConflict, schedulePush } = useTempoSync();
const { state, isEnabled, syncNow, resolveConflict, schedulePush } = useTenureSync();
```

---

## API Endpoints

### POST /api/sync/{app}/push

```typescript
// Request
{
  data: object; // Full app data snapshot
  localVersion: number; // Client's current version
  deviceId: string; // Unique device identifier
}

// Success Response (200)
{
  success: true;
  version: number; // New version number
  checksum: string; // SHA-256 of stored data
  timestamp: string; // ISO timestamp
}

// Conflict Response (409)
{
  error: 'Version conflict';
  code: 'CONFLICT';
  localVersion: number;
  serverVersion: number;
  serverModified: string;
  serverDeviceId: string;
}
```

### GET /api/sync/{app}/pull

```typescript
// Response (200)
{
  success: true;
  data: object;
  meta: {
    version: number;
    lastModified: string;
    deviceId: string;
    checksum: string;
    size: number;
  };
  availableVersions: number[];
}
```

### GET /api/sync/{app}/meta

```typescript
// Response (200)
{
  success: true;
  exists: boolean;
  meta: SyncMeta | null;
  availableVersions: number[];
}
```

---

## Version History

The system keeps the last 5 versions per app in R2, enabling rollback:

```
sync/{userId}/{app}/
├── current.json
├── meta.json
└── history/
    ├── 1.json
    ├── 2.json
    ├── 3.json
    ├── 4.json
    └── 5.json
```

---

## Offline Handling

- **Detection:** `navigator.onLine` + `online`/`offline` events
- **Queuing:** Changes tracked via `pendingChanges` flag, push queued for when online
- **Retry:** Online event triggers immediate `checkAndSync()`
- **BroadcastChannel:** Continues to work offline (same-device tabs share localStorage)

---

## Security

- **Authentication:** All sync endpoints require valid JWT via `authFetch`
- **User isolation:** R2 paths are scoped to `{userId}` - users can only access their own data
- **Device tracking:** Each browser gets a persistent `deviceId` for conflict attribution
- **Transport:** HTTPS only (Cloudflare enforced)
- **At rest:** Plain JSON in R2 (no encryption at rest currently)

---

## UI Integration

### Tenure

- Cloud sync section in Settings (`SyncSettings.tsx`)
- Shows sync status, last sync time, error state
- Manual "Sync Now" button
- Conflict resolution modal when conflicts detected

### Tempo

- Cloud sync section in Settings Sidebar (`settings-sidebar.tsx`)
- Same features as Tenure
- Integrated into existing settings panel

---

## Troubleshooting

### Sync not working

1. Check subscription: `canUseTenureSync()` / `canUseTempoSync()` in browser console
2. Check network: `navigator.onLine`
3. Check JWT: `localStorage.getItem('taco_session_token')`
4. Check sync meta: `localStorage.getItem('taco_sync_tenure_meta')`

### Debug utilities (browser console)

```javascript
// Tenure
window.TACo.sync.status(); // Current sync state
window.TACo.sync.forcePush(); // Force push now
window.TACo.sync.forcePull(); // Force pull now
window.TACo.sync.checkSubscription(); // Check subscription
```

### Conflict loop

1. Choose one device as "source of truth"
2. On that device: "Keep My Changes"
3. On other devices: "Use Server Data"

### Data loss recovery

1. Check R2: `sync/{userId}/{app}/history/` has last 5 versions
2. Each version has timestamp metadata
3. Manual recovery possible via R2 dashboard

---

## Auth Resilience

Sync depends on a valid JWT for all API calls. The auth validation flow has been hardened to prevent transient server errors from destroying valid sessions.

### Server-Side (`functions/api/auth/validate.ts`)

The validate endpoint uses **two separate try/catch blocks** to distinguish auth errors from infrastructure errors:

```
STEP 1: JWT Verification (errors → 401)
  - Token missing/malformed → 401 UNAUTHORIZED
  - Token expired → 401 SESSION_EXPIRED
  - Signature invalid → 401 INVALID_SESSION

STEP 2: D1 Database Queries (errors → 500)
  - D1 cold start timeout → 500 SERVER_ERROR
  - Query failure → 500 SERVER_ERROR
  - User not found → 401 USER_NOT_FOUND (legitimate auth error)
```

Previously, both steps were in a single try/catch, so a D1 cold start would return 401 — making the client permanently destroy a valid token.

### Client-Side (`src/lib/auth.ts`)

`validateSession()` only clears the token for **definitive auth failures**:

| Server Response         | Client Action                                                       |
| ----------------------- | ------------------------------------------------------------------- |
| 200 OK                  | Cache user data, return user                                        |
| 401 + `SESSION_EXPIRED` | Clear token (legitimate)                                            |
| 401 + `INVALID_SESSION` | Clear token (legitimate)                                            |
| 401 + `INVALID_TOKEN`   | Clear token (legitimate)                                            |
| 401 + `USER_NOT_FOUND`  | Clear token (legitimate)                                            |
| 500 + `SERVER_ERROR`    | **Preserve token**, show yellow warning toast, use cached user data |
| 503 / network error     | **Preserve token**, use offline/cached user data                    |

The yellow warning toast (`showTransientAuthError()`) displays for 5 seconds:

> "Temporary server issue - using cached session data"

---

## Reactive Sync Listeners

When a sync pull writes new data to localStorage, UI components must re-read and re-render. This is achieved through a custom `StorageEvent` pattern.

### How It Works

1. `setTempoData()` / `setTenureData()` write to localStorage, then dispatch:

   ```typescript
   window.dispatchEvent(new StorageEvent('storage', { key: 'tempo_sync_updated' }));
   ```

2. Each Tempo component/hook listens for this event and reloads its data:
   ```typescript
   onMount(() => {
     const handler = (e: StorageEvent) => {
       if (e.key === 'tempo_sync_updated') {
         loadData(); // Re-read from localStorage
       }
     };
     window.addEventListener('storage', handler);
     onCleanup(() => window.removeEventListener('storage', handler));
   });
   ```

### Components with Sync Listeners

| Component / Hook         | Reload Function                           | Notes                                             |
| ------------------------ | ----------------------------------------- | ------------------------------------------------- |
| `QueueView.tsx`          | `loadTasks()`                             | Reloads queue task list                           |
| `LedgerList.tsx`         | `loadEntries()`                           | Reloads ledger entries                            |
| `useSessionCrud.ts`      | `refreshSessions()`                       | Reloads session list                              |
| `useSession.ts`          | `reloadSessionFromStorage()`              | Skips reload if timer is actively running locally |
| `YourTempoDashboard.tsx` | `loadData()`                              | Reloads analytics/debriefs                        |
| `NotificationCenter.tsx` | `loadData()`                              | Only reloads when panel is open                   |
| `LedgerCadences.tsx`     | `loadCadences(entryId)`                   | Reloads cadence data                              |
| `CalendarWidget.tsx`     | `loadCadences()`                          | Reloads calendar cadences                         |
| `settings-sidebar.tsx`   | Inline reload from `TempoSettingsService` | Reloads all 8 setting signals                     |
| `profile-sidebar.tsx`    | Inline reload from `TempoProfileService`  | Reloads all 13 profile signals                    |

### Tenure Equivalent

Tenure uses the same pattern with `tenure_sync_updated`. The Tenure stores (`pipeline/store.ts`, `prepare/store.ts`, `prosper/store.ts`) already had reactive `createEffect` watchers, so they pick up changes automatically when localStorage is written.

---

## Sync Data Validation

Server-pulled data is validated at the sync boundary using Zod schemas before being written to localStorage. This prevents corrupted or malformed server data from overwriting valid local data.

### Validation Strategy

The validation is **lenient by design** — using `.passthrough()` on object schemas so that:

1. Unknown fields from newer app versions are preserved (forward compatibility)
2. Only structurally invalid data is rejected (wrong types, missing required fields)
3. Individual field failures don't reject the entire sync payload

Each field in the sync data shape is validated independently. If a field fails validation, it is **skipped** (not written to localStorage), and the failure is logged. Valid fields are still applied. This ensures a single corrupted field doesn't block the entire sync.

### Tempo Validation Schema

Defined in `src/lib/sync/tempo-sync.ts`:

| Field           | Zod Schema                             | Behavior on Failure               |
| --------------- | -------------------------------------- | --------------------------------- |
| `sessions`      | `z.record(z.string(), z.unknown())`    | Skip (preserve local sessions)    |
| `queueTasks`    | `QueueTasksStorageSchema`              | Skip (preserve local tasks)       |
| `queueSettings` | `QueueSettingsSchema.passthrough()`    | Skip (preserve local settings)    |
| `ledger`        | `LedgerStorageSchema.passthrough()`    | Skip (preserve local ledger)      |
| `yourTempo`     | `YourTempoStorageSchema.passthrough()` | Skip (preserve local data)        |
| `tasks`         | `z.array(z.unknown())`                 | Skip (legacy, minimal validation) |
| `debriefs`      | `z.array(z.unknown())`                 | Skip (minimal validation)         |
| `userProfile`   | `z.record(z.string(), z.unknown())`    | Skip (no strict schema yet)       |
| `appSettings`   | `z.record(z.string(), z.unknown())`    | Skip (no strict schema yet)       |

### Tenure Validation Schema

Defined in `src/lib/sync/tenure-sync.ts`:

| Field              | Zod Schema                                          | Behavior on Failure |
| ------------------ | --------------------------------------------------- | ------------------- |
| `applications`     | `z.array(JobApplicationSchema.passthrough())`       | Skip                |
| `profile`          | `UserProfileSchema.passthrough().nullable()`        | Skip                |
| `settings`         | `ProspectSettingsSchema.passthrough()`              | Skip                |
| `masterResume`     | `MasterResumeSchema.passthrough().nullable()`       | Skip                |
| `variants`         | `z.array(ResumeVariantSchema.passthrough())`        | Skip                |
| `wizardState`      | `WizardStateSchema.passthrough()`                   | Skip                |
| `mutationHistory`  | `z.array(MutationHistoryEntrySchema.passthrough())` | Skip                |
| `salaryHistory`    | `SalaryHistorySchema.passthrough().nullable()`      | Skip                |
| `checkIns`         | `z.array(QuarterlyCheckInSchema.passthrough())`     | Skip                |
| `accomplishments`  | `z.array(AccomplishmentEntrySchema.passthrough())`  | Skip                |
| `employmentState`  | `EmploymentStateSchema.passthrough()`               | Skip                |
| `reviewCycles`     | `z.array(ReviewCycleSchema.passthrough())`          | Skip                |
| `selfReviews`      | `z.array(SelfReviewSchema.passthrough())`           | Skip                |
| `externalFeedback` | `z.array(ExternalFeedbackSchema.passthrough())`     | Skip                |
| `accolades`        | `z.array(AccoladeEntrySchema.passthrough())`        | Skip                |
| `featureFlags`     | `TenureFeatureFlagsSchema.passthrough()`            | Skip                |

---

## Future Considerations

### Multiplayer / Collaboration (Tempo Ledger)

When we add real-time collaboration (compositions, shared ledger entries), the current architecture will need:

1. **Durable Objects** for WebSocket hub (real-time presence + broadcast)
2. **CRDT or OT** for conflict-free concurrent editing
3. **Field-level merge** instead of whole-document replacement

The current `SyncManager` architecture is designed to accommodate this:

- The `BroadcastChannel` pattern works identically for collaboration messages
- `pushImmediately()` can be extended to push to a Durable Object instead of R2
- The `setData` callback can be replaced with a CRDT merge function

### Timer State Across Devices (Future Enhancement)

Timer state sync uses a **hybrid approach** combining legacy countdown fields with timestamp-based fields for cross-device accuracy:

#### Implemented

`sessionStorage.saveTimerState()` now writes both legacy and timestamp-based fields:

```typescript
// Legacy fields (backward compat, used by local timer UI)
activeTimeBox: { storyId, timeBoxIndex } | null
timeRemaining: number | null       // Seconds remaining (decremented locally)
isTimerRunning: boolean
lastTickAt: number | null           // Date.now() of last tick

// Timestamp-based fields (for cross-device sync accuracy)
timerStartedAt: string | null       // ISO timestamp when timer was started
timerDurationSeconds: number | null // Total duration at start
```

#### Push Behavior

Timer state pushes are **selective** to avoid flooding the sync system:

- **Timer start/stop/complete**: Calls `notifyTempoDataChanged(true)` → immediate push
- **Every 1-second tick**: Does NOT push (would generate 60 pushes/minute per active timer)
- **Detection**: Compares `wasRunning !== isTimerRunning || activeTimeBox === null`

#### Pull Protection

When a sync pull arrives with session data, `setTempoData()` protects active local timers:

1. `getActiveTimerDates()` scans localStorage for sessions where `isTimerRunning === true`
2. For each active timer date, server session data is merged but local timer fields are preserved:
   - `activeTimeBox`, `timeRemaining`, `isTimerRunning`, `lastTickAt`
   - `timerStartedAt`, `timerDurationSeconds`
3. Non-active sessions are overwritten normally

This prevents the scenario where Device B's stale timer data overwrites Device A's actively running timer.

#### Future: Full Timestamp-Based Sync

The `timerStartedAt` + `timerDurationSeconds` fields enable a future enhancement where any device can calculate the correct remaining time:

```typescript
const elapsed = (Date.now() - new Date(timerStartedAt).getTime()) / 1000;
const remaining = Math.max(0, timerDurationSeconds - elapsed);
```

This would allow timer continuation across devices without the current protection logic.

---

## Data-Loss Prevention Contract

> **CRITICAL:** These rules exist because a real user-reported bug let a fresh browser login silently erase server-side resume data. Every synced dataset must follow all five rules.

### Rule 1: Writer Notifies

Every function that writes to a sync-registered localStorage key MUST call the corresponding `notifyXxxDataChanged()` helper after the write succeeds.

**Correct:**

```typescript
// File: src/stores/assessment-store.ts
import { notifyTenureDataChanged } from '../lib/sync/tenure-sync';

export function saveAssessmentStore(store: AssessmentStore): void {
  localStorage.setItem(ASSESSMENT_STORE_KEY, JSON.stringify(store));
  setAssessmentStoreSignal(store);
  notifyTenureDataChanged(); // Without this, the write never syncs.
}
```

**Failure mode:** Without the notify call, the sync engine never learns the data changed. It only pushes when another key in the same snapshot happens to change within the 30s debounce window. Most writes silently fail to sync across devices. This was the root cause of the "interests don't sync" bug.

### Rule 2: Reader Reactive

Every component or hook that reads a sync-registered key MUST either go through a SolidJS signal/store OR register a `storage` event listener for `{app}_sync_updated` plus the specific key.

**Correct (signal-based):**

```typescript
const [assessmentStore, setAssessmentStoreSignal] =
  createSignal<AssessmentStore>(loadAssessmentStoreRaw());

window.addEventListener('storage', (event) => {
  if (event.key === 'tenure_sync_updated' || event.key === ASSESSMENT_STORE_KEY) {
    setAssessmentStoreSignal(loadAssessmentStoreRaw());
  }
});

export function getRiasecAssessment(): RiasecAssessment | null {
  return assessmentStore().riasec; // Reactive: re-renders on sync pull.
}
```

**Failure mode:** A component using raw `localStorage.getItem(...)` inside `createMemo` has no dependency to trigger re-evaluation when a sync pull writes new data. The UI stays on the stale value until full page reload.

### Rule 3: Empty Local Cannot Win

The `SyncManager` enforces this automatically via three mechanisms:

1. **`_isInitialSync` push guards** — `schedulePush`, `pushImmediately`, `forcePush`, and `pushWithBeacon` all short-circuit while `_isInitialSync` is true. Reactive effects that fire on store initialization (with empty/default state) cannot escape this window. `pendingChanges = true` is still set, so legitimate edits made during the window are not silently lost — but they are not allowed to leak as empty-data pushes either.

2. **`isLocalDataEmpty()` check in `checkAndSync`** — on the "server has no data" path, the check previously used `Object.keys(data).length > 0`, which is always true for a fresh device's default-populated snapshot. The new check walks the object recursively: empty arrays, nulls, empty strings, and objects whose every value is also empty all count as empty. No empty-push can slip through.

3. **Completeness-aware conflict auto-resolution** — when the server returns 409, the manager calls `isLocalDataEmpty()` BEFORE the standard retry loop. If local is empty, the manager pulls the server data unconditionally and discards the 409'd push. The user never sees a conflict modal for this case. Additionally, `resolveConflict('local')` has a safety override: if a modal does somehow appear and the user clicks "Keep Local", the manager verifies local is non-empty before honoring the choice.

**Do NOT bypass these guards** with direct `authFetch` calls to sync endpoints. Always go through `schedulePush` / `pushImmediately` / `forcePush`.

### Rule 4: `init()` is Awaitable

`syncManager.init()` returns a cached Promise. All callers share the same underlying promise, so `await syncManager.init()` in `onMount` guarantees the initial round-trip has completed before the awaiting code continues. Fire-and-forget (`.catch()` without `await`) is allowed **only** if an `InitialSyncOverlay` is rendered to block interaction during the wait.

**Correct (with overlay):**

```typescript
onMount(async () => {
  const syncManager = getTenureSyncManager();
  if (syncManager) {
    if (syncManager.isDoingInitialSync()) {
      setShowInitialSyncOverlay(true);
    }
    // Fire-and-forget is safe BECAUSE the overlay blocks the UI until
    // onInitialSyncComplete fires.
    syncManager.init().catch((err) => logger.sync.warn('Sync init failed:', err));
  }
});
```

**Also correct (explicit await, no overlay):**

```typescript
await syncManager.init();
```

### Rule 5: `InitialSyncOverlay` in Every App Root

Every app with a sync manager (Tenure, Tempo, and any future app) MUST render `<InitialSyncOverlay>` when `syncManager.isDoingInitialSync()` is true on first mount. This is the user-facing complement to the internal push guards — it prevents the user from editing the UI in ways that would otherwise race with the initial pull.

**Reference wiring:** `src/components/tenure/TenureApp.tsx` + `src/components/tempo/TempoApp.tsx`.

### Verification Checklist

When adding a new dataset to sync, verify:

- [ ] Key added to `STORAGE_KEYS` and included in both `getXxxData()` and `setXxxData()`
- [ ] Zod validator added to the field validators object
- [ ] All writers call `notifyXxxDataChanged()` after `localStorage.setItem`
- [ ] All readers go through a signal OR register a storage listener
- [ ] Added to the User Data Protection table in `AGENTS.md` with `Synced: Yes`
- [ ] New test in `src/test/` that exercises: write → notify, pull → reader updates

---

## TACoSync Platform (Phase 1)

The TACoSync Platform is a next-generation sync architecture built on IndexedDB with three specialized engines for different data patterns.

### Architecture Overview

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                         TACoSync Platform                                    │
│                                                                              │
│  ┌──────────────────┐  ┌──────────────────┐  ┌──────────────────┐          │
│  │ SnapshotHistory  │  │   AppendLog      │  │   EntityCrud     │          │
│  │    Engine        │  │    Engine        │  │    Engine        │          │
│  │                  │  │                  │  │                  │          │
│  │ • Resume versions│  │ • Audit trails   │  │ • Standard CRUD  │          │
│  │ • Full snapshots │  │ • Mutation log   │  │ • Soft delete    │          │
│  │ • Diff/restore   │  │ • Hash chaining  │  │ • Conflict mgmt  │          │
│  └────────┬─────────┘  └────────┬─────────┘  └────────┬─────────┘          │
│           │                     │                     │                      │
│           └─────────────────────┼─────────────────────┘                      │
│                                 ▼                                            │
│                    ┌─────────────────────────────┐                          │
│                    │      IndexedDB Layer       │                          │
│                    │    (idb-keyval wrapper)    │                          │
│                    └─────────────────────────────┘                          │
└─────────────────────────────────────────────────────────────────────────────┘
```

### Three Sync Engines

| Engine                    | Data Pattern            | Use Case                | Key Features                                            |
| ------------------------- | ----------------------- | ----------------------- | ------------------------------------------------------- |
| **SnapshotHistoryEngine** | Full-document snapshots | Resume Repository       | Version history, diff/restore, auto-prune (50 versions) |
| **AppendLogEngine**       | Immutable append-only   | Audit trails, mutations | Hash-chained integrity, time-range queries              |
| **EntityCrudEngine**      | Standard CRUD entities  | Applications, variants  | Optimistic updates, soft delete, conflict resolution    |

### Implementation

**Location:** `src/lib/sync/engines/`

```typescript
// Create engines with typed stores
import { createSnapshotHistoryEngine } from '@/lib/sync/engines';
import { resumeVersionStore } from '@/lib/storage/idb';

const engine = await createSnapshotHistoryEngine<ResumeBundle>(
  'tenure-resume-repository',
  resumeVersionStore,
  { maxVersions: 50, autoPrune: true }
);

// Core operations
const snapshot = await engine.createSnapshot(data, {
  name: 'Pre-mutation backup',
  changeType: 'manual',
  tags: ['important'],
});

const diff = await engine.compareSnapshots(fromId, toId);
const restored = await engine.restoreSnapshot(id);
```

### Resume Repository Integration

The Resume Repository (Tenure Extras feature) is the first production use of the TACoSync Platform:

**Location:** `src/components/tenure/prepare/repository/`

| Component                  | Purpose                      |
| -------------------------- | ---------------------------- |
| `resume-repository.ts`     | Core API for version control |
| `ResumeRepositoryPage.tsx` | Version history UI           |
| `VersionDiffView.tsx`      | Field-level diff display     |
| `RestoreVersionModal.tsx`  | Restore confirmation         |

**Prepare Store v2** (`store-idb.ts`) integrates auto-snapshots:

- Automatic migration from localStorage on first load
- 5-second debounced auto-snapshots on manual edits
- Pre-mutation snapshots before AI tailoring
- Full backward compatibility with existing sync system

### IndexedDB Schema

```typescript
// Database: 'taco-db'
enum IdbStoreName {
  // Tenure
  TenureResumeVersions = 'tenure:resume:versions',
  TenureMutationLog = 'tenure:mutation:log',
  TenurePrepareData = 'tenure:prepare:data',
  TenurePipelineData = 'tenure:pipeline:data',
  // Tempo
  TempoSessionData = 'tempo:session:data',
  // Meta
  RepositoryMeta = 'repository:meta',
  SyncMeta = 'sync:meta',
}
```

### Migration Strategy

Prepare Store v2 includes automatic migration:

1. **First load:** Detects localStorage data, migrates to IndexedDB
2. **Status tracking:** Records migration completion in IDB
3. **Fallback:** Falls back to localStorage if IDB unavailable
4. **Sync compatibility:** Maintains existing sync integration

```typescript
// Migration happens automatically on init
import { prepareStoreV2, usePrepareStoreInit } from './repository';

// In component
const isReady = usePrepareStoreInit(); // Waits for migration + IDB init
```

### Feature Gating

Resume Repository requires Tenure Extras subscription:

```typescript
import { canUseResumeRepository } from '@/lib/feature-gates';

const access = canUseResumeRepository();
if (!access.allowed) {
  // Show paywall
}
```

---

## Related Documentation

- [Feature Gating](./FEATURE_GATING.md) - Subscription checks
- [Testing](./TESTING.md) - Sync tests in `src/test/sync.test.ts`
- [Tempo Sync Integration](../tempo/SYNC_INTEGRATION.md) - Tempo-specific details
- [Tenure Sync Integration](../tenure/SYNC_INTEGRATION.md) - Tenure-specific details
- [Storage & Sync Research](../research/scalability/sync.md) - Technology evaluations

**See:** `AGENTS.md` §3 for the frontend UX contract that accompanies this architecture.
