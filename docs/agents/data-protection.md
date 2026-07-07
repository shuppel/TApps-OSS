# Data Protection: User Data, Storage Keys, Sync Contracts

## CRITICAL: User Data Protection

**User data is SACRED. Any code that could delete, reset, or overwrite user data requires explicit safeguards.**

### Hard Rules

1. **NEVER silently delete or reset user data**
   - No `return createEmptyStorage()` or `return []` on validation failure
   - No `localStorage.removeItem()` without user confirmation
   - No `localStorage.setItem()` with empty data to overwrite existing data

2. **Schema validation failures MUST preserve data**
   - If Zod validation fails, try to migrate/fix the data
   - If migration fails, throw an error - NEVER silently reset
   - Log the validation error for debugging

3. **All "clear" or "reset" functions MUST:**
   - Require explicit user confirmation in the UI
   - Create a backup before clearing
   - Log the action with context

4. **Backup before destructive operations**
   - Before any migration, backup the current data
   - Keep at least 1 previous version in localStorage
   - Pattern: `{key}_backup` alongside `{key}`

### Anti-Patterns (NEVER DO)

```typescript
// WRONG - Silent data loss on validation failure
if (!validated.success) {
  return createEmptyStorage(); // USER DATA GONE FOREVER
}

// WRONG - Overwriting without backup
localStorage.setItem(KEY, JSON.stringify(newData));

// WRONG - Removing without confirmation
localStorage.removeItem(KEY);
```

### Correct Patterns

```typescript
// CORRECT - Preserve data on validation failure
if (!validated.success) {
  log.error('Validation failed, attempting migration', validated.error);
  const migrated = migrateData(parsed);
  const revalidated = Schema.safeParse(migrated);
  if (!revalidated.success) {
    throw new Error('Data migration failed - manual recovery needed');
  }
  return revalidated.data;
}

// CORRECT - Backup before write
function saveWithBackup(key: string, data: unknown): void {
  const existing = localStorage.getItem(key);
  if (existing) {
    localStorage.setItem(`${key}_backup`, existing);
  }
  localStorage.setItem(key, JSON.stringify(data));
}

// CORRECT - Clear with confirmation and backup
async function clearAllData(): Promise<void> {
  // This should only be called AFTER UI confirmation
  const existing = localStorage.getItem(KEY);
  if (existing) {
    localStorage.setItem(`${KEY}_backup_${Date.now()}`, existing);
  }
  localStorage.setItem(KEY, JSON.stringify(createEmptyStorage()));
  log.warn('User cleared all data - backup created');
}
```

### localStorage Keys with User Data

These keys contain user data that MUST be protected. The `Synced` column indicates whether the key is wired into the sync engine's snapshot (pushed/pulled across devices).

| Key                                | App       | Contains                                                 | Synced |
| ---------------------------------- | --------- | -------------------------------------------------------- | ------ |
| `tempo_ledger`                     | Tempo     | Ledger entries, relationships, comments                  | Yes    |
| `tempo_queue_tasks`                | Tempo     | Queue tasks                                              | Yes    |
| `tempo_queue_settings`             | Tempo     | Queue settings                                           | Yes    |
| `tempo_user_profile`               | Tempo     | Work mode, focus settings, notification prefs            | Yes    |
| `tempo_app_settings`               | Tempo     | AI config, default tab, task defaults                    | Yes    |
| `tempo_your_tempo`                 | Tempo     | Your Tempo analytics / reports state                     | Yes    |
| `session-{YYYY-MM-DD}`             | Tempo     | Daily session data                                       | Yes    |
| `torodoro-session-debriefs`        | Tempo     | Session debriefs                                         | Yes    |
| `tempo_dismissed_threats`          | Tempo     | Dismissed notification threats with 24h moratorium timestamps | No     |
| `tempo_snoozed_threats`            | Tempo     | Snoozed notification threats with expiration timestamps  | No     |
| `tempo_onboarding`                 | Tempo     | Onboarding progress, milestones, step state              | No     |
| `tenure_onboarding`                | Tenure    | Onboarding progress, milestones, step state              | No     |
| `braingate_onboarding`             | BrainGate | Onboarding progress, milestones, step state              | No     |
| `tenure_prospect_applications`     | Tenure    | Job applications                                         | Yes    |
| `tenure_prospect_profile`          | Tenure    | User profile                                             | Yes    |
| `tenure_prospect_settings`         | Tenure    | Pipeline settings                                        | Yes    |
| `tenure_prepare_master_resume`     | Tenure    | **Migrated to IDB `tenure:prepare:data/masterResume` in v1.2.0.** Original stays as read-only backup until v1.2.5 cleanup. | No (backup only) |
| `tenure_prepare_variants`          | Tenure    | **Migrated to IDB in v1.2.0.** Backup only.              | No (backup only) |
| `tenure_prepare_wizard`            | Tenure    | **Migrated to IDB in v1.2.0.** Backup only.              | No (backup only) |
| `tenure_prepare_current_variant`   | Tenure    | **Migrated to IDB in v1.2.0.** Backup only.              | No (backup only) |
| `tenure_prepare_mutation_history`  | Tenure    | **Migrated to IDB in v1.2.0.** Backup only.              | No (backup only) |
| `tenure_assessments`               | Tenure    | Interests (RIASEC), personality (OCEAN), Jungian results | Yes    |
| `tenure_prosper_salary_history`    | Tenure    | Salary history                                           | Yes    |
| `tenure_prosper_check_ins`         | Tenure    | Quarterly check-ins                                      | Yes    |
| `tenure_prosper_accomplishments`   | Tenure    | Accomplishments                                          | Yes    |
| `tenure_prosper_employment_state`  | Tenure    | Current employment state                                 | Yes    |
| `tenure_prosper_review_cycles`     | Tenure    | Review cycles                                            | Yes    |
| `tenure_prosper_self_reviews`      | Tenure    | Self reviews                                             | Yes    |
| `tenure_prosper_external_feedback` | Tenure    | External feedback                                        | Yes    |
| `tenure_prosper_accolades`         | Tenure    | Accolades                                                | Yes    |
| `tenure_apply_search_history`      | Tenure    | Job search history                                       | Yes    |
| `tenure_apply_favorite_searches`   | Tenure    | Favorite searches                                        | Yes    |
| `tenure_apply_applied_jobs`        | Tenure    | Applied job IDs                                          | Yes    |

### IndexedDB Stores with User Data (TACoSync Platform)

These stores use IndexedDB (not localStorage). All stores are subject to the same data-loss prevention rules.

**v1.2.0 update:** Tenure Prepare data now lives in IndexedDB and is synced via the async SyncManager callbacks. The previously-documented "legacy localStorage bridge" did not exist in code; that footnote has been removed. Future IDB migrations (Pipeline, Prosper, Tempo) will follow the same async-provider pattern established in v1.2.0.

| Store Name               | App    | Contains                                                       | Synced |
| ------------------------ | ------ | -------------------------------------------------------------- | ------ |
| `tenure:prepare:data`    | Tenure | Master resume, variants, wizard, current variant ID, mutation history | **Yes** (v1.2.0) |
| `tenure:resume:versions` | Tenure | Resume version snapshots (full history, Resume Repository)     | No (device-local) |
| `repository:meta`        | Tenure | Resume repository configuration                                | No |
| `sync:meta`              | All    | Sync engine metadata (reserved, not yet populated)             | No |

**Sync mechanics for `tenure:prepare:data`:**

- `tenure-sync.ts` reads/writes these IDB keys via `createEncryptedIdbStore()` wrapping `prepareDataStore`.
- Sensitive PII fields in `masterResume` (contact email, phone, address, summary, rawText) are encrypted at rest when the user has configured encryption and unlocked their master key. Without encryption, values are plaintext (same semantics as pre-v1.2.0 localStorage).
- Cross-tab propagation uses `BroadcastChannel('taco-sync-tenure')` with a `DATA_CHANGED` message — IndexedDB writes do NOT fire native `storage` events, so the channel is the only reliable cross-tab signal.
- Forward migration from localStorage runs once on first v1.2.0 boot; completion flag `tenure_v1_2_0_migration_completed` guards re-runs.

**See:** `docs/core/IDB_MIGRATION_PLAN_v1.2.0.md` for the full v1.2.0 design.
**See:** `docs/core/SYNC_ARCHITECTURE.md` for the data-loss-prevention contract every synced key must satisfy.
**See:** `docs/product/releases/RELEASE_v1.2.0.md` for release notes.
**See:** `src/lib/storage/idb.ts` for IndexedDB layer implementation.
**See:** `src/lib/storage/encrypted-idb.ts` for the field-level encryption wrapper.
**See:** `src/lib/storage/migrate-prepare-to-idb.ts` for the forward-migration utility.

### Sync Data-Loss Prevention Contract (MANDATORY)

Any writer/reader of a sync-registered key MUST follow these rules to prevent silent data loss across devices:

1. **Writer Notifies** — Every function that writes to a synced key MUST call the corresponding `notifyXxxDataChanged()` helper after the write succeeds. Without this, changes never push to the server. The bug fix for interests not syncing was entirely caused by `saveAssessmentStore()` missing this call.

2. **Reader Reactive** — Every component or hook that reads a synced key MUST go through a SolidJS signal/store, OR register a `storage` event listener for `{app}_sync_updated` plus the specific key. Raw `localStorage.getItem()` in a render path will not re-render when a sync pull arrives.

3. **Empty Local Cannot Win** — The SyncManager's `_isInitialSync` guard prevents push methods from firing before the initial pull completes. `isLocalDataEmpty()` and the completeness-aware conflict auto-resolver ensure that even if an edge case leaks through, an empty-local state will never overwrite populated server data. Do NOT bypass these guards with direct `authFetch` calls to sync endpoints.

4. **init() is Awaitable** — `syncManager.init()` returns a cached promise. `await syncManager.init()` in `onMount` guarantees the initial round-trip has completed. Fire-and-forget (`.catch()` without `await`) is allowed only if an `InitialSyncOverlay` is rendered to block interaction during the wait.

5. **InitialSyncOverlay in Every App Root** — Every app with a sync manager (Tenure, Tempo) MUST render `<InitialSyncOverlay>` when `syncManager.isDoingInitialSync()` is true on first mount. This is the user-facing complement to the internal push guards.

---
