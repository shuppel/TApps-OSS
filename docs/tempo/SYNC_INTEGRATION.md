# Tempo Sync Integration

> See [Sync Architecture](../core/SYNC_ARCHITECTURE.md) for the complete system documentation.

## Quick Reference

**Sync Manager:** `src/lib/sync/tempo-sync.ts`

**Subscription Check:** `canUseTempoSync()` in `src/lib/feature-gates.ts`

**UI Location:** Settings sidebar (`settings-sidebar.tsx`)

---

## Synced Storage Keys

| Key                         | Data                                |
| --------------------------- | ----------------------------------- |
| `session-{date}`            | Session data (prefix-based)         |
| `tempo_queue_tasks`         | Queue tasks                         |
| `tempo_queue_settings`      | Queue settings                      |
| `tempo_tasks`               | Legacy tasks (deprecated)           |
| `torodoro-session-debriefs` | Debrief data                        |
| `tempo_ledger`              | Ledger entries, relations, comments |

---

## Push Strategy: Immediate

All Tempo service files use **immediate push** (`notifyTempoDataChanged(true)`). Every save, delete, or reset in a Tempo service is a discrete user action that should sync to the server as fast as possible.

```typescript
import { notifyTempoDataChanged } from '@/lib/sync';

// After saving, deleting, or resetting data:
notifyTempoDataChanged(true); // Pushes to server immediately + broadcasts to other tabs
```

**Why immediate?** Tempo services are called directly by user actions (create task, complete timebox, save debrief, etc.). There are no reactive `createEffect` watchers that could cause push-pull feedback loops.

---

## Integrated Service Files

The following files call `notifyTempoDataChanged(true)` after data mutations:

| File                                                                     | Trigger Points                         |
| ------------------------------------------------------------------------ | -------------------------------------- |
| `src/components/tempo/ledger/services/ledger.service.ts`                 | After ledger save                      |
| `src/components/tempo/lib/sessionStorage.ts`                             | Session save, delete, clear (3 points) |
| `src/components/tempo/queue/services/queue.service.ts`                   | StorageService `onSave` callback (x2)  |
| `src/components/tempo/services/tempo-profile.service.ts`                 | Profile save, reset                    |
| `src/components/tempo/services/tempo-settings.service.ts`                | Settings save, reset                   |
| `src/components/tempo/services/debrief-storage.service.ts`               | Debrief save, delete                   |
| `src/components/tempo/your-tempo/services/your-tempo-storage.service.ts` | Your Tempo save                        |

---

## Usage in Components

```typescript
import { useTempoSync } from '@/lib/sync';

const { state, isEnabled, syncNow, resolveConflict } = useTempoSync();
```

---

## Cross-Tab Sync (BroadcastChannel)

When multiple tabs are open on the same device, `BroadcastChannel('taco-sync-tempo')` provides instant cross-tab sync without any server calls. Both immediate and debounced pushes broadcast to other tabs, so same-device tabs always see changes instantly regardless of server push timing.

See [Sync Architecture - BroadcastChannel](../core/SYNC_ARCHITECTURE.md#broadcastchannel-same-device-cross-tab-sync) for details.
