# Nurture Migration: Technical Specification

> Detailed technical comparison between original Expo/Jazz implementation and target TaCo/SolidJS implementation.

---

## Architecture Comparison

### Original Stack (Expo/Jazz)

| Layer       | Technology                             | Purpose               |
| ----------- | -------------------------------------- | --------------------- |
| Framework   | React Native + Expo                    | Cross-platform mobile |
| State       | Jazz (CoValues)                        | CRDT-based sync       |
| Styling     | NativeWind (Tailwind)                  | Utility-first CSS     |
| Navigation  | Expo Router                            | File-based routing    |
| Storage     | Jazz Cloud                             | Automatic sync        |
| Native APIs | expo-contacts, expo-call-log, expo-sms | Device data mining    |

### Target Stack (TaCo/SolidJS)

| Layer       | Technology             | Purpose                     |
| ----------- | ---------------------- | --------------------------- |
| Framework   | SolidJS + Vite         | Reactive web framework      |
| State       | Solid Signals + Stores | Fine-grained reactivity     |
| Styling     | Inline styles + CSS    | TaCo design tokens          |
| Navigation  | @solidjs/router        | Client-side routing         |
| Storage     | localStorage + Zod     | Local-first with validation |
| Native APIs | None (Web APIs only)   | Manual import/logging       |

---

## Library Crossover Matrix

| Expo/React Native             | SolidJS/Web Equivalent       | Notes                              |
| ----------------------------- | ---------------------------- | ---------------------------------- |
| `react`                       | `solid-js`                   | Different reactivity model         |
| `react-native`                | HTML + CSS                   | Standard web elements              |
| `expo-contacts`               | File import + Google API     | No native contact access           |
| `expo-call-log`               | Manual logging               | No call log access on web          |
| `expo-sms`                    | Manual logging               | No SMS access on web               |
| `jazz-tools`                  | Zod + localStorage           | Similar validation, different sync |
| `react-native-reanimated`     | CSS transitions / motion-one | Web animation libraries            |
| `nativewind`                  | TaCo design tokens           | Inline styles with variables       |
| `@react-native-async-storage` | localStorage                 | Browser storage                    |
| `expo-haptics`                | N/A (no haptics on web)      | Could use Vibration API            |
| `expo-notifications`          | Web Push API                 | Browser notifications              |

---

## Key Technical Differences

### 1. Reactivity Model

**React Native (Original)**

```tsx
// React uses hooks and re-renders entire components
const [count, setCount] = useState(0);
useEffect(() => {
  console.log(count);
}, [count]);
```

**SolidJS (Target)**

```tsx
// SolidJS uses signals with fine-grained updates
const [count, setCount] = createSignal(0);
createEffect(() => {
  console.log(count()); // Note: count() not count
});
```

### 2. Props Handling

**React Native (Original)**

```tsx
function Contact({ name, layer }) {
  return (
    <Text>
      {name} - Layer {layer}
    </Text>
  );
}
```

**SolidJS (Target)**

```tsx
// NEVER destructure props in SolidJS - breaks reactivity
function Contact(props) {
  return (
    <span>
      {props.name} - Layer {props.layer}
    </span>
  );
}
```

### 3. Data Validation

**Jazz (Original)**

```typescript
import { co, z } from 'jazz-tools';

export const Contact = co.map({
  name: z.string(),
  dunbarLayer: z.number().optional(),
});
```

**Zod (Target)**

```typescript
import { z } from 'zod';

export const ContactSchema = z.object({
  id: z.string(),
  name: z.string().min(1).max(200),
  dunbarLayer: z.number().min(0).max(5).optional(),
});
export type Contact = z.infer<typeof ContactSchema>;
```

### 4. Storage Pattern

**Jazz (Original)**

```typescript
// Automatic CRDT sync to Jazz Cloud
const contact = useCoState(Contact, contactId);
contact.name = 'New Name'; // Auto-syncs
```

**localStorage (Target)**

```typescript
// Manual save with backup
function saveContact(contact: Contact): void {
  const storage = loadStorage();
  const existing = storage.contacts.findIndex((c) => c.id === contact.id);
  if (existing >= 0) {
    storage.contacts[existing] = contact;
  } else {
    storage.contacts.push(contact);
  }
  saveWithBackup(STORAGE_KEY, storage);
}
```

---

## Data Flow Architecture

### Original (Jazz)

```
Device APIs ──► Data Mining ──► Jazz CoValues ──► Jazz Cloud
     │              │                │               │
     │              ▼                ▼               ▼
     │         Calculate         Local State      Sync to
     │         Dunbar Layers     (Auto-reactive)  Other Devices
     │              │
     ▼              ▼
  Contacts,     Layer
  Calls,        Assignment
  SMS
```

### Target (TaCo)

```
Import Wizard ──► Contact Parser ──► Zod Validation ──► localStorage
     │                 │                    │               │
     │                 ▼                    ▼               ▼
     │            Normalize            Validated       Persisted
     │            vCard/CSV/           Contact         with Backup
     │            Google                Objects
     │
     ▼
  Manual         ──► Interaction ──► Update Metrics ──► Recalculate
  Interaction        Logged           (score, etc.)     Dunbar Layers
  Logging
```

---

## API Limitations (Web vs Native)

### Not Available on Web

| Native API                    | What It Did          | Web Alternative                          |
| ----------------------------- | -------------------- | ---------------------------------------- |
| `Contacts.getContactsAsync()` | Read device contacts | Import wizard (vCard, CSV, Google OAuth) |
| `CallLog.getCallLogs()`       | Read call history    | Manual interaction logging               |
| `SMS.getMessagesAsync()`      | Read SMS threads     | Manual interaction logging               |
| `Haptics.impactAsync()`       | Vibration feedback   | None (optional Vibration API)            |

### Available on Web

| Feature            | Web API                             | Notes                    |
| ------------------ | ----------------------------------- | ------------------------ |
| Push Notifications | `Notification` API + Service Worker | Requires user permission |
| Background Sync    | Service Worker                      | For recurring reminders  |
| File Import        | `File` API                          | vCard/CSV parsing        |
| OAuth              | Standard OAuth 2.0                  | Google Contacts API      |
| Offline Storage    | localStorage / IndexedDB            | 5-10MB limit             |

---

## Performance Considerations

### Contact Scale

- Original: 1500+ contacts loaded via native APIs
- Target: Same scale but imported manually

### Storage Strategy

| Approach                | Pros                  | Cons               |
| ----------------------- | --------------------- | ------------------ |
| Single localStorage key | Simple, atomic saves  | Large JSON parsing |
| Multiple keys per layer | Lazy loading          | Complex sync logic |
| IndexedDB               | Better for large data | More complex API   |

**Decision**: Start with single localStorage key (matches Ledger pattern). Optimize if performance becomes an issue.

### Lazy Loading

The original used per-layer ContactSummaryLists for lazy loading. We can implement similar patterns if needed:

```typescript
// Future optimization if needed
const STORAGE_KEYS = {
  layer0: 'nurture_layer_0',
  layer1: 'nurture_layer_1',
  // ...
};
```

---

## Security Considerations

### Data Protection

- All data stored locally (localStorage)
- No server-side storage of contact data
- Backup before any destructive operation
- Never silently delete user data (per AGENTS.md)

### OAuth (Google Contacts)

- Use server-side token exchange (Cloudflare Worker)
- Never expose client secrets
- Minimal scope: `https://www.googleapis.com/auth/contacts.readonly`

---

## Browser Compatibility

| Feature         | Chrome | Firefox | Safari  | Edge |
| --------------- | ------ | ------- | ------- | ---- |
| localStorage    | Yes    | Yes     | Yes     | Yes  |
| File API        | Yes    | Yes     | Yes     | Yes  |
| Notifications   | Yes    | Yes     | Partial | Yes  |
| Service Workers | Yes    | Yes     | Yes     | Yes  |
| OAuth Popup     | Yes    | Yes     | Yes     | Yes  |

---

## Migration Risk Assessment

| Risk                        | Impact | Mitigation                                    |
| --------------------------- | ------ | --------------------------------------------- |
| Users expect auto-detection | HIGH   | Recurring Patterns feature to reduce friction |
| Large contact imports fail  | MEDIUM | Chunked import with progress feedback         |
| localStorage size limits    | LOW    | IndexedDB fallback if needed                  |
| Push notification fatigue   | LOW    | Smart scheduling, user controls               |
