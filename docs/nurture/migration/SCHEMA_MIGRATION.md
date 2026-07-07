# Nurture Schema Migration: Jazz → Zod

> Detailed mapping from Jazz CoValue schemas to Zod validation schemas.

---

## Schema Overview

### Original Jazz Schemas

Located in `temp/nurture-refactor-1.2/jazz/`:

- `schema.ts` - Core contact/interaction models (378 lines)
- `harvestSchema.ts` - Volition/quest system (594 lines)

### Target Zod Schema

To be created at `src/schemas/nurture.schema.ts`

---

## Core Models Migration

### Contact

**Jazz (Original)**

```typescript
export const Contact = co.map({
  sourceId: z.string().optional(),
  name: z.string(),
  phoneNumber: z.string().optional(),
  email: z.string().optional(),
  photoUrl: z.string().optional(),

  // Behavioral Metrics
  dunbarLayer: z.number().optional(), // 0-6
  interactionScore: z.number().optional(),
  lastInteraction: z.string().optional(),
  interactionFrequency: z.number().optional(),
  reciprocityScore: z.number().optional(),
  contactInitiationRatio: z.number().optional(),
  averageResponseTime: z.number().optional(),

  // Raw counts
  callCount: z.number().optional(),
  smsCount: z.number().optional(),
  totalDuration: z.number().optional(),

  // Relationship classification
  relationshipType: z.enum(['FAMILY', 'FRIEND', 'BUSINESS']).optional(),
  isFamily: z.boolean().optional(),
  familyTier: z.enum(['NUCLEAR', 'SECONDARY', 'TERTIARY']).optional(),
  familyRole: z.string().optional(),
  connectionOrigin: z
    .enum(['FAMILY_FRIEND', 'NEIGHBOR', 'SCHOOL', 'HOBBY_SPORTS', 'WORK', 'OTHER'])
    .optional(),

  // User Intent
  targetLayer: z.number().optional(),
  cultivationGoal: z.enum(['MAINTAIN', 'STRENGTHEN', 'RECONNECT', 'DEPRIORITIZE']).optional(),
  notes: z.string().optional(),
  manualLayerOverride: z.boolean().optional(),
  lockedLayer: z.number().optional(),

  // Manual Tracking
  qualityRating: z.number().min(1).max(5).optional(),
  manuallyPinned: z.boolean().optional(),
  lastManualInteraction: z.string().optional(),

  // Ranking
  intuitiveRank: z.number().optional(),
  intuitiveRankedAt: z.string().optional(),
  quickSortStatus: z.enum(['not_sorted', 'sorted', 'hidden']).optional(),

  createdAt: z.string(),
});
```

**Zod (Target)**

```typescript
// Enums first
export const RelationshipTypeSchema = z.enum(['FAMILY', 'FRIEND', 'BUSINESS']);
export type RelationshipType = z.infer<typeof RelationshipTypeSchema>;

export const FamilyTierSchema = z.enum(['NUCLEAR', 'SECONDARY', 'TERTIARY']);
export type FamilyTier = z.infer<typeof FamilyTierSchema>;

export const ConnectionOriginSchema = z.enum([
  'FAMILY_FRIEND',
  'NEIGHBOR',
  'SCHOOL',
  'HOBBY_SPORTS',
  'WORK',
  'OTHER',
]);
export type ConnectionOrigin = z.infer<typeof ConnectionOriginSchema>;

export const CultivationGoalSchema = z.enum([
  'MAINTAIN',
  'STRENGTHEN',
  'RECONNECT',
  'DEPRIORITIZE',
]);
export type CultivationGoal = z.infer<typeof CultivationGoalSchema>;

export const QuickSortStatusSchema = z.enum(['not_sorted', 'sorted', 'hidden']);
export type QuickSortStatus = z.infer<typeof QuickSortStatusSchema>;

// Main Contact schema
export const ContactSchema = z.object({
  id: z.string(),
  sourceId: z.string().optional(), // Original import ID

  // Basic Info
  name: z.string().min(1).max(200),
  phoneNumber: z.string().max(30).optional(),
  email: z.string().email().optional(),
  photoUrl: z.string().url().optional(),

  // Dunbar Layer (0-5, or 6 for hidden/graveyard)
  dunbarLayer: z.number().min(0).max(6).optional(),

  // Behavioral Metrics (calculated)
  interactionScore: z.number().min(0).max(100).optional(),
  lastInteraction: z.string().optional(), // ISO date
  interactionFrequency: z.number().optional(), // interactions per month
  reciprocityScore: z.number().min(0).max(1).optional(),

  // Raw counts (from manual logging, not device mining)
  manualInteractionCount: z.number().default(0),
  totalCallDuration: z.number().optional(), // minutes

  // Relationship Classification
  relationshipType: RelationshipTypeSchema.optional(),
  isFamily: z.boolean().default(false),
  familyTier: FamilyTierSchema.optional(),
  familyRole: z.string().max(50).optional(),
  connectionOrigin: ConnectionOriginSchema.optional(),
  connectionContext: z.string().max(200).optional(), // school name, company, etc.

  // User Intent & Overrides
  targetLayer: z.number().min(0).max(5).optional(),
  cultivationGoal: CultivationGoalSchema.optional(),
  notes: z.string().max(2000).optional(),
  manualLayerOverride: z.boolean().default(false),
  lockedLayer: z.number().min(0).max(5).optional(),

  // Quality Signals
  qualityRating: z.number().min(1).max(5).optional(),
  manuallyPinned: z.boolean().default(false),

  // Ranking (from Would You Rather sessions)
  intuitiveRank: z.number().optional(),
  intuitiveRankedAt: z.string().optional(),
  rankingSessionId: z.string().optional(),
  quickSortStatus: QuickSortStatusSchema.default('not_sorted'),
  quickSortedAt: z.string().optional(),

  // Metadata
  tags: z.array(z.string().max(50)).max(20).optional(),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type Contact = z.infer<typeof ContactSchema>;
```

---

### Interaction

**Jazz (Original)**

```typescript
export const Interaction = co.map({
  contactId: z.string(),
  contactName: z.string(),
  date: z.string(),
  type: z.enum(['face-to-face', 'call', 'text', 'video', 'email', 'social-media', 'other']),
  duration: z.number().optional(),
  quality: z.number().min(1).max(5),
  notes: z.string().optional(),
  platform: z.string().optional(),
  location: z.string().optional(),
  source: z.enum(['manual', 'automatic']),
  createdAt: z.string(),
});
```

**Zod (Target)**

```typescript
export const InteractionTypeSchema = z.enum([
  'face-to-face',
  'call',
  'text',
  'video',
  'email',
  'social-media',
  'other',
]);
export type InteractionType = z.infer<typeof InteractionTypeSchema>;

export const InteractionSchema = z.object({
  id: z.string(),
  contactId: z.string(),
  contactName: z.string(), // Denormalized for display

  date: z.string(), // ISO date
  type: InteractionTypeSchema,
  duration: z.number().min(0).optional(), // minutes
  quality: z.number().min(1).max(5),

  notes: z.string().max(2000).optional(),
  platform: z.string().max(50).optional(), // "WhatsApp", "Zoom", etc.
  location: z.string().max(200).optional(),

  // NEW: Recurring pattern reference
  recurringPatternId: z.string().optional(),

  // Source is always 'manual' on web (no auto-detection)
  source: z.literal('manual').default('manual'),

  createdAt: z.string(),
});
export type Interaction = z.infer<typeof InteractionSchema>;
```

---

### Ranking Session

**Jazz (Original)**

```typescript
export const RankingSession = co.map({
  sessionId: z.string(),
  createdAt: z.string(),
  lastUpdatedAt: z.string(),
  expiresAt: z.string(),

  violatedLayer: z.number(),
  violatedLayerName: z.string(),
  currentCapacity: z.number(),
  maxCapacity: z.number(),
  overageCount: z.number(),

  algorithm: z.enum(['mergesort', 'quicksort', 'swiss-tournament']),
  phase: z.enum(['sorting', 'tiering', 'ranking', 'completed']),

  contactIds: z.array(z.string()),
  currentPairIndex: z.number(),
  totalComparisonsNeeded: z.number(),
  completedComparisons: z.number(),
  comparisonIds: z.array(z.string()),

  finalRanking: z.array(z.string()).optional(),
  contactsStaying: z.array(z.string()).optional(),
  contactsMovingDown: z.array(z.string()).optional(),

  questionBankSeed: z.number(),
  skipCount: z.number(),
  contradictionCount: z.number(),

  status: z.enum(['active', 'paused', 'completed', 'abandoned']),
  completedAt: z.string().optional(),
  totalDurationMs: z.number().optional(),
});
```

**Zod (Target)**

```typescript
export const RankingAlgorithmSchema = z.enum(['mergesort', 'swiss-tournament']);
export type RankingAlgorithm = z.infer<typeof RankingAlgorithmSchema>;

export const RankingPhaseSchema = z.enum(['sorting', 'completed']);
export type RankingPhase = z.infer<typeof RankingPhaseSchema>;

export const RankingStatusSchema = z.enum(['active', 'paused', 'completed', 'abandoned']);
export type RankingStatus = z.infer<typeof RankingStatusSchema>;

export const RankingSessionSchema = z.object({
  id: z.string(),
  createdAt: z.string(),
  updatedAt: z.string(),
  expiresAt: z.string(), // 7 days max

  // Context
  violatedLayer: z.number().min(0).max(4),
  violatedLayerName: z.string(),
  currentCapacity: z.number(),
  maxCapacity: z.number(),
  overageCount: z.number(),

  // Algorithm
  algorithm: RankingAlgorithmSchema,
  phase: RankingPhaseSchema,

  // Contacts being ranked
  contactIds: z.array(z.string()),

  // Progress
  currentPairIndex: z.number(),
  totalComparisonsNeeded: z.number(),
  completedComparisons: z.number(),

  // Merge sort state (serialized for resumability)
  algorithmState: z.string().optional(), // JSON serialized

  // Results
  finalRanking: z.array(z.string()).optional(),
  contactsStaying: z.array(z.string()).optional(),
  contactsMovingDown: z.array(z.string()).optional(),

  // Session metadata
  questionBankSeed: z.number(),
  skipCount: z.number().default(0),
  contradictionCount: z.number().default(0),

  status: RankingStatusSchema,
  completedAt: z.string().optional(),
  totalDurationMs: z.number().optional(),
});
export type RankingSession = z.infer<typeof RankingSessionSchema>;
```

---

### Comparison

**Jazz (Original)**

```typescript
export const Comparison = co.map({
  contactAId: z.string(),
  contactBId: z.string(),
  contactAName: z.string(),
  contactBName: z.string(),
  chosenId: z.string(),
  questionId: z.string(),
  questionText: z.string(),
  timestamp: z.string(),
  responseTimeMs: z.number(),
  wasSkipped: z.boolean(),
});
```

**Zod (Target)**

```typescript
export const ComparisonSchema = z.object({
  id: z.string(),
  sessionId: z.string(), // Link to RankingSession

  contactAId: z.string(),
  contactBId: z.string(),
  contactAName: z.string(),
  contactBName: z.string(),

  chosenId: z.string(),
  questionId: z.string(),
  questionText: z.string(),

  timestamp: z.string(),
  responseTimeMs: z.number(),
  wasSkipped: z.boolean().default(false),
});
export type Comparison = z.infer<typeof ComparisonSchema>;
```

---

### Volition (Quest)

**Jazz (Original)**

```typescript
export const Volition = co.map({
  id: z.string(),
  type: z.string(),
  name: z.string(),
  description: z.string(),
  emoji: z.string(),

  isActive: z.boolean(),
  startedAt: z.string().optional(),
  completedAt: z.string().optional(),
  pausedAt: z.string().optional(),

  dailyTarget: z.number(),
  totalTarget: z.number().optional(),
  currentProgress: z.number(),

  streakCount: z.number(),
  longestStreak: z.number(),
  lastCompletedDate: z.string().optional(),

  badgeId: z.string().optional(),
  rewardDescription: z.string().optional(),

  enableDailyModal: z.boolean(),
  modalType: z.string().optional(),
  targetLayer: z.number().optional(),
  contactFilter: z.string().optional(),

  estimatedMinutesPerWeek: z.number(),
});
```

**Zod (Target)**

```typescript
export const VolitionTypeSchema = z.enum(['RANKING', 'MAINTENANCE', 'QUALITY', 'DISCOVERY']);
export type VolitionType = z.infer<typeof VolitionTypeSchema>;

export const ModalTypeSchema = z.enum(['RANKING', 'CONTACT', 'RATE']);
export type ModalType = z.infer<typeof ModalTypeSchema>;

export const ContactFilterSchema = z.enum(['LAPSED', 'FREQUENT', 'ALL']);
export type ContactFilter = z.infer<typeof ContactFilterSchema>;

export const VolitionSchema = z.object({
  id: z.string(),
  type: VolitionTypeSchema,
  name: z.string().min(1).max(100),
  description: z.string().max(500),
  emoji: z.string().max(4), // Emoji can be multi-codepoint

  isActive: z.boolean().default(false),
  startedAt: z.string().optional(),
  completedAt: z.string().optional(),
  pausedAt: z.string().optional(),

  // Progress
  dailyTarget: z.number().min(1),
  totalTarget: z.number().optional(),
  currentProgress: z.number().default(0),

  // Streaks
  streakCount: z.number().default(0),
  longestStreak: z.number().default(0),
  lastCompletedDate: z.string().optional(),

  // Rewards
  badgeId: z.string().optional(),
  rewardDescription: z.string().max(200).optional(),

  // Modal configuration
  enableDailyModal: z.boolean().default(false),
  modalType: ModalTypeSchema.optional(),
  targetLayer: z.number().min(0).max(5).optional(),
  contactFilter: ContactFilterSchema.optional(),

  estimatedMinutesPerWeek: z.number().min(0),
});
export type Volition = z.infer<typeof VolitionSchema>;
```

---

### Badge

**Jazz (Original)**

```typescript
export const Badge = co.map({
  id: z.string(),
  name: z.string(),
  description: z.string(),
  emoji: z.string(),
  category: z.string(),
  requirementType: z.string(),
  requirementTarget: z.number().optional(),
  volitionId: z.string().optional(),
  isUnlocked: z.boolean(),
  unlockedAt: z.string().optional(),
  progress: z.number().optional(),
  unlocks: z.array(z.string()).optional(),
});
```

**Zod (Target)**

```typescript
export const BadgeCategorySchema = z.enum(['COMPLETION', 'STREAK', 'ACTION', 'QUALITY']);
export type BadgeCategory = z.infer<typeof BadgeCategorySchema>;

export const RequirementTypeSchema = z.enum(['COUNT', 'STREAK', 'COMPLETE_ALL']);
export type RequirementType = z.infer<typeof RequirementTypeSchema>;

export const BadgeSchema = z.object({
  id: z.string(),
  name: z.string().min(1).max(50),
  description: z.string().max(200),
  emoji: z.string().max(4),

  category: BadgeCategorySchema,
  requirementType: RequirementTypeSchema,
  requirementTarget: z.number().optional(),
  volitionId: z.string().optional(),

  isUnlocked: z.boolean().default(false),
  unlockedAt: z.string().optional(),
  progress: z.number().default(0),

  unlocks: z.array(z.string()).optional(), // Feature IDs
});
export type Badge = z.infer<typeof BadgeSchema>;
```

---

## NEW: Web-Specific Schemas

### RecurringPattern (NEW)

Not in original - critical for reducing manual logging friction on web.

```typescript
export const RecurrenceFrequencySchema = z.enum([
  'daily',
  'weekly',
  'biweekly',
  'monthly',
  'custom',
]);
export type RecurrenceFrequency = z.infer<typeof RecurrenceFrequencySchema>;

export const RecurringPatternSchema = z.object({
  id: z.string(),
  name: z.string().min(1).max(100), // "Tuesday Soccer", "Monthly Book Club"

  // Contacts involved
  contactIds: z.array(z.string()),

  // Schedule
  frequency: RecurrenceFrequencySchema,
  dayOfWeek: z.number().min(0).max(6).optional(), // 0=Sunday
  dayOfMonth: z.number().min(1).max(31).optional(),
  time: z
    .string()
    .regex(/^\d{2}:\d{2}$/)
    .optional(),

  // Interaction defaults
  defaultType: InteractionTypeSchema,
  defaultDuration: z.number().optional(), // minutes
  defaultLocation: z.string().max(200).optional(),

  // Tracking
  lastTriggered: z.string().optional(),
  nextOccurrence: z.string().optional(),
  isActive: z.boolean().default(true),

  createdAt: z.string(),
  updatedAt: z.string(),
});
export type RecurringPattern = z.infer<typeof RecurringPatternSchema>;
```

### ImportSource (NEW)

Track where contacts came from for deduplication.

```typescript
export const ImportSourceTypeSchema = z.enum([
  'manual',
  'vcard',
  'csv',
  'google_contacts',
  'linkedin',
]);
export type ImportSourceType = z.infer<typeof ImportSourceTypeSchema>;

export const ImportSourceSchema = z.object({
  id: z.string(),
  type: ImportSourceTypeSchema,
  filename: z.string().optional(),
  importedAt: z.string(),
  contactCount: z.number(),
  duplicatesSkipped: z.number().default(0),
});
export type ImportSource = z.infer<typeof ImportSourceSchema>;
```

---

## Storage Schema

```typescript
export const NurtureStorageSchema = z.object({
  // Core data
  contacts: z.array(ContactSchema),
  interactions: z.array(InteractionSchema),

  // Ranking system
  rankingSessions: z.array(RankingSessionSchema),
  comparisons: z.array(ComparisonSchema),

  // Gamification
  volitions: z.array(VolitionSchema),
  badges: z.array(BadgeSchema),

  // Web-specific
  recurringPatterns: z.array(RecurringPatternSchema),
  importSources: z.array(ImportSourceSchema),

  // Settings
  userSettings: UserSettingsSchema.optional(),

  // Cached dashboard data
  dashboardSummary: DashboardSummarySchema.optional(),

  // Metadata
  lastUpdated: z.string(),
  version: z.number().default(1),
});
export type NurtureStorage = z.infer<typeof NurtureStorageSchema>;
```

---

## Migration Notes

1. **ID Generation**: Jazz auto-generates IDs. Use `crypto.randomUUID()` in TaCo.
2. **Timestamps**: Both use ISO strings. No conversion needed.
3. **source field**: Always 'manual' on web (no auto-detection).
4. **callCount/smsCount**: Renamed to `manualInteractionCount` (aggregate).
5. **New fields**: `recurringPatternId`, `importSources`, etc.
