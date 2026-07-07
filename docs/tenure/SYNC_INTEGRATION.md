# Tenure Sync Integration

> See [Sync Architecture](../core/SYNC_ARCHITECTURE.md) for the complete system documentation.

## Quick Reference

**Sync Manager:** `src/lib/sync/tenure-sync.ts`

**Subscription Check:** `canUseTenureSync()` in `src/lib/feature-gates.ts`

**UI Location:** Settings page (`SyncSettings.tsx`)

---

## Synced Storage Keys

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

---

## Push Strategy: Debounced (via Reactive Effects)

Tenure stores use **debounced push** (`notifyTenureDataChanged()` with default `false`). This is intentional and critical.

```typescript
import { notifyTenureDataChanged } from '@/lib/sync';

// In a createEffect (reactive watcher):
createEffect(() => {
  const _ = [state.data?.updatedAt, state.items.length];
  notifyTenureDataChanged(); // Debounced: waits 30s after last change
});
```

### Why Debounced Instead of Immediate?

Tenure stores (`pipeline/store.ts`, `prepare/store.ts`, `prosper/store.ts`) use SolidJS `createEffect` reactive watchers. These effects fire on **every state change**, including when data is written to localStorage during a pull from the server.

If these used immediate push, it would create a feedback loop:

1. Server pull writes new data to localStorage
2. `setData()` dispatches a `StorageEvent`
3. Reactive effect detects the state change
4. Effect calls `notifyTenureDataChanged(true)` -- immediate push
5. Push increments the server version
6. Next poll detects newer server version -- pulls again
7. Infinite loop

The 30-second debounce absorbs these reactive re-fires and only pushes once things settle.

### Same-Device Tabs Are Still Instant

Even though the server push is debounced, `BroadcastChannel('taco-sync-tenure')` notifies other tabs immediately. Other tabs on the same device re-read from localStorage and update their reactive stores without waiting for the server roundtrip.

---

## Integrated Stores

| Store                                                    | Push Strategy | Why                             |
| -------------------------------------------------------- | ------------- | ------------------------------- |
| `src/components/tenure/pipeline/store.ts` (createEffect) | Debounced     | Reactive watcher, fires on pull |
| `src/components/tenure/prepare/store.ts` (createEffect)  | Debounced     | Reactive watcher, fires on pull |
| `src/components/tenure/prosper/store.ts` (createEffect)  | Debounced     | Reactive watcher, fires on pull |

---

## Usage in Components

```typescript
import { useTenureSync } from '@/lib/sync';

const { state, isEnabled, syncNow, resolveConflict } = useTenureSync();
```

---

## Debug Utilities (Browser Console)

```javascript
window.TACo.sync.status(); // Current sync state
window.TACo.sync.forcePush(); // Force push now
window.TACo.sync.forcePull(); // Force pull now
window.TACo.sync.checkSubscription(); // Check subscription status
```

---

## Cross-Tab Sync (BroadcastChannel)

See [Sync Architecture - BroadcastChannel](../core/SYNC_ARCHITECTURE.md#broadcastchannel-same-device-cross-tab-sync) for details.
