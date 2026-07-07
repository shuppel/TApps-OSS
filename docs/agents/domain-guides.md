# Domain Guides: Feature Gating, Date/Time, Premium Features

## Premium Features & Feature Gating

**ALWAYS use the centralized feature gating system for subscription checks.**

```typescript
// CORRECT - Use feature-gates.ts
import { canUseMutation, canUseTempoAI, canUseEchopraxAI } from '@/lib/feature-gates';
import { Paywall } from '@/components/common/Paywall';

const access = canUseMutation();
if (!access.allowed) {
  setShowPaywall(true);
  return;
}

<Paywall
  isOpen={showPaywall()}
  onClose={() => setShowPaywall(false)}
  feature="tenure_extras"  // or 'tempo_extras', 'echoprax_extras', 'sync', 'backup'
/>

// INCORRECT - Don't check subscriptions directly
if (!user?.subscriptions?.includes('tenure_extras')) { ... }
```

**Rules:**

1. All subscription checks go through `src/lib/feature-gates.ts`
2. All upgrade prompts use `src/components/common/Paywall.tsx`
3. Add new features to `FEATURE_CONFIGS` in Paywall component
4. Never create custom paywall modals per feature

**See:** `docs/core/FEATURE_GATING.md` for complete patterns and examples

---

## Date/Time Handling - USE date-utils.ts

**CRITICAL: JavaScript Date parsing is timezone-sensitive and causes bugs.**

Always use the utilities from `src/components/tempo/lib/date-utils.ts`:

```typescript
import {
  getLocalToday,
  formatLocalDate,
  parseLocalDate,
  parseLocalDateTime,
  formatLocalTime,
  startOfLocalDay,
} from '@/components/tempo/lib/date-utils';

// CORRECT - Parse date strings as local time
const date = parseLocalDate('2026-01-28'); // Date-only string
const dateTime = parseLocalDateTime('2026-01-28T20:00'); // DateTime string

// CORRECT - Format dates using local timezone
const today = getLocalToday(); // "2026-01-28"
const formatted = formatLocalDate(new Date()); // "2026-01-28"
const time = formatLocalTime(new Date()); // "8:00 PM"

// WRONG - These cause timezone bugs!
new Date('2026-01-28'); // Parsed as UTC, wrong day!
date.toISOString().split('T')[0]; // Returns UTC date, wrong day!
```

### Why This Matters

```javascript
// In US Eastern timezone (UTC-5) at any time of day:
new Date('2026-01-28');
// Creates: 2026-01-28T00:00:00.000Z (UTC midnight)
// Displays as: 2026-01-27T19:00:00 (7 PM on Jan 27!)

// The fix:
parseLocalDate('2026-01-28');
// Creates: 2026-01-28T00:00:00 LOCAL TIME
// Displays as: 2026-01-28T00:00:00 (Correct!)
```

### When to Use Each Function

| Function                  | Use For                                          |
| ------------------------- | ------------------------------------------------ |
| `parseLocalDate(str)`     | YYYY-MM-DD strings (date inputs, nextCheckIn)    |
| `parseLocalDateTime(str)` | YYYY-MM-DDTHH:mm strings (datetime-local inputs) |
| `formatLocalDate(date)`   | Converting Date to YYYY-MM-DD for storage        |
| `formatLocalTime(date)`   | Displaying time (e.g., "8:00 PM")                |
| `getLocalToday()`         | Getting today's date string                      |
| `startOfLocalDay(date)`   | Normalizing a Date to local midnight             |

---
