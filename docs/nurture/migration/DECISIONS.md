# Nurture Migration: Decisions & Open Questions

> Tracking key architectural decisions, assumptions, and open questions.

---

## Decision Log

### D1: Storage Strategy

**Decision**: Single localStorage key (`nurture_data`)
**Date**: January 2026
**Status**: DECIDED

**Context**:
The original Jazz implementation used lazy-loaded per-layer contact lists. We need to decide between:

- Option A: Single key (simpler, matches Ledger pattern)
- Option B: Multiple keys per layer (better for large datasets)

**Decision**: Start with single key, matching the Ledger pattern. This simplifies:

- Atomic saves (all-or-nothing)
- Backup/restore operations
- Schema migrations

**Trade-offs**:

- Pro: Simpler implementation
- Pro: Matches existing TaCo patterns
- Con: Large JSON parsing for 1500+ contacts
- Con: May hit localStorage limits (5MB)

**Mitigation**: Monitor performance. If issues arise, migrate to IndexedDB or split keys.

---

### D2: Interaction Data Source

**Decision**: Manual-only (no auto-detection)
**Date**: January 2026
**Status**: DECIDED

**Context**:
The original app auto-detected calls and SMS. Web has no equivalent APIs.

**Decision**: All interactions are manually logged. Compensate with:

1. Recurring Patterns feature (log 10 people with one tap)
2. Quick Log modal (accessible from anywhere)
3. Push notification reminders

**Trade-offs**:

- Pro: Works on all browsers
- Pro: User has full control
- Con: More friction than auto-detection
- Con: May miss interactions users forget to log

**Mitigation**: Recurring Patterns is critical - prioritize this feature.

---

### D3: Contact Import Priority

**Decision**: Implement all 4 formats (vCard, CSV, Google, LinkedIn)
**Date**: January 2026
**Status**: DECIDED

**Rationale**:

- vCard: Standard format, works with iPhone/Android/Outlook exports
- CSV: Universal, allows custom imports
- Google Contacts: Seamless for Gmail users
- LinkedIn: Important for professional network

**Implementation Order**:

1. vCard (most common personal export)
2. CSV (universal fallback)
3. Google Contacts (OAuth setup required)
4. LinkedIn (specific format parsing)

---

### D4: Dunbar Layer Names

**Decision**: Keep original names
**Date**: January 2026
**Status**: DECIDED

| Layer  | Name          | Capacity  |
| ------ | ------------- | --------- |
| 0      | Loved Ones    | 5         |
| 1      | Inner Circle  | 15        |
| 2      | Clan          | 50        |
| 3      | Tribe         | 150       |
| 4      | Acquaintances | 500       |
| 5      | Social Nebula | 1500      |
| Hidden | Graveyard     | Unlimited |

**Rationale**: Names are based on anthropological research and are used consistently in the original PRD. No reason to change.

---

### D5: Ranking Algorithm State Persistence

**Decision**: Serialize to JSON string in localStorage
**Date**: January 2026
**Status**: DECIDED

**Context**:
Merge sort requires maintaining complex state (sorted sublists, current merge operation). Jazz auto-synced this. We need manual persistence.

**Decision**: Serialize the `RankingState` object to JSON in the `algorithmState` field of `RankingSession`. On resume, deserialize and continue.

**Serialized State**:

```typescript
interface SerializedRankingState {
  sortedLists: string[][];
  currentMerge: {
    leftList: string[];
    rightList: string[];
    result: string[];
    leftIndex: number;
    rightIndex: number;
  } | null;
  comparisonGraph: [string, string[]][]; // Map serialized as entries
}
```

---

### D6: Push Notification Implementation

**Decision**: Browser Push API with Service Worker
**Date**: January 2026
**Status**: DECIDED (implementation PENDING)

**Context**:
Need to replace native push notifications for check-in reminders.

**Decision**: Use standard Web Push API:

1. Service Worker for background handling
2. VAPID keys for authentication
3. Server-side push via Cloudflare Worker

**Scope**:

- Check-in reminders
- Pattern reminders
- Streak warnings
- Badge notifications

**NOT in scope**:

- Real-time sync (no multiplayer planned)

---

### D7: Photo Storage

**Decision**: URL references only (no blob storage)
**Date**: January 2026
**Status**: DECIDED

**Context**:
Original could access device photos. Web options:

- Store Base64 in localStorage (bloats storage)
- Upload to cloud storage (complexity, cost)
- URL references only (simple)

**Decision**: `photoUrl` field stores URL only. Sources:

- Google Contacts API returns photo URLs
- Users can link to existing photos online
- No file upload in MVP

**Future**: Could add Cloudflare R2 storage for uploaded photos.

---

### D8: Offline Support

**Decision**: Read-only offline, queue writes for sync
**Date**: January 2026
**Status**: DECIDED

**Context**:
PWA can work offline. What functionality should be available?

**Decision**:

- **READ**: Full access to contacts, history, patterns
- **WRITE**: Queue new interactions for sync when online
- **IMPORT**: Requires online (file picker may work, OAuth won't)

**Implementation**: Service worker caches app shell + last known data state.

---

## Open Questions

### Q1: Google Contacts OAuth Setup

**Status**: OPEN
**Priority**: HIGH (blocks Google import)

**Question**: Do we need to set up a new Google Cloud project, or can we use an existing TaCo project?

**Required**:

- Google Cloud project with People API enabled
- OAuth 2.0 credentials (client ID, client secret)
- Redirect URI configured
- Cloudflare Worker for token exchange

**Action**: Check existing Google Cloud setup in TaCo.

---

### Q2: vCard Parser Implementation

**Status**: OPEN
**Priority**: MEDIUM

**Question**: Use npm package or implement custom parser?

**Options**:

- `vcard-parser` npm package (small, unmaintained)
- `vcard4` npm package (more complete)
- Custom implementation (full control, more work)

**Recommendation**: Start with custom implementation for basic fields (name, email, phone). Expand as needed.

---

### Q3: CSV Parsing Library

**Status**: OPEN
**Priority**: LOW

**Question**: Use npm package or native implementation?

**Options**:

- `papaparse` (popular, full-featured, 30KB)
- Native `String.split()` (simple, no dependencies)

**Recommendation**: Start native for simple CSV. Add papaparse if complex cases arise.

---

### Q4: Badge Visual Design

**Status**: OPEN
**Priority**: LOW

**Question**: Should badges use emoji (as in original) or custom icons?

**Original**: Uses emoji (🎯, 👥, 🔥, etc.)

**Options**:

- Keep emoji (simple, cross-platform)
- Custom SVG icons (consistent with TaCo design)
- Phosphor Icons (matches rest of TaCo)

**Recommendation**: Keep emoji for MVP. Consider custom icons later.

---

### Q5: Data Export Format

**Status**: OPEN
**Priority**: LOW

**Question**: What export formats should we support?

**Options**:

1. Full JSON backup (for restore)
2. Contacts-only CSV (for other apps)
3. Contacts-only vCard (for contact apps)
4. All of the above

**Recommendation**: Implement all three. JSON for backup, CSV/vCard for portability.

---

### Q6: Family Name Detection

**Status**: OPEN
**Priority**: LOW

**Question**: Should we auto-detect family based on last name matching?

**Original**: Had `FamilyNames` schema for smart matching (birth name, spouse name, etc.)

**Consideration**: This is helpful for initial import but could mis-classify people with common surnames.

**Recommendation**: Port the feature but make it a suggestion, not automatic assignment.

---

## Assumptions

These are assumptions made in the absence of explicit decisions. Override by making a formal decision.

### A1: No Real-Time Sync

**Assumption**: Nurture is single-user, local-only. No Jazz-style multiplayer sync.
**Rationale**: Simplifies architecture. User data stays on their device.

### A2: No Server-Side Contact Storage

**Assumption**: Contacts are never uploaded to TaCo servers.
**Rationale**: Privacy-first design. Only metadata (analytics) might be shared if user opts in.

### A3: English-Only for MVP

**Assumption**: All strings are English. No i18n in first version.
**Rationale**: Reduces scope. Can add i18n later.

### A4: Mobile-First but Desktop-Ready

**Assumption**: Design for mobile browsers first, ensure desktop works.
**Rationale**: Matches original mobile app UX expectations.

### A5: No Contact Merging

**Assumption**: Duplicate detection shows options but doesn't auto-merge.
**Rationale**: Merging is complex (which phone number to keep?). Let user decide.

---

## Decision Template

When making new decisions, use this template:

```markdown
### D[N]: [Title]

**Decision**: [One-line summary]
**Date**: [Date]
**Status**: DECIDED / OPEN / SUPERSEDED

**Context**:
[Why is this decision needed?]

**Options Considered**:

1. [Option A]
2. [Option B]
3. [Option C]

**Decision**: [Chosen option]

**Rationale**: [Why this option?]

**Trade-offs**:

- Pro: [Benefit]
- Con: [Drawback]

**Mitigation**: [How to address cons]
```

---

## Change Log

| Date     | Decision | Change                       |
| -------- | -------- | ---------------------------- |
| Jan 2026 | D1-D8    | Initial decisions documented |
|          |          |                              |
