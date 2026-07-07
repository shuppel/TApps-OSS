# Tenure Data Model & Entity Relations

**Single Source of Truth for all data structures in Tenure**

Last Updated: May 2026

---

## Storage Architecture

Tenure uses localStorage with module-specific prefixes. Each module manages its own data independently.

### Storage Key Prefixes

| Module       | Prefix             | Primary Keys                                                                          |
| ------------ | ------------------ | ------------------------------------------------------------------------------------- |
| **Discover** | `tenure_discover_` | `answers`, `riasec_scores`, `ocean_scores`, `jungian_scores`                          |
| **Prepare**  | `tenure_prepare_`  | `profile`, `experiences`, `resume_variants`                                           |
| **Prospect** | `tenure_prospect_` | `profile`, `applications`, `settings`, `notification_interactions`                    |
| **Prosper**  | `tenure_prosper_`  | `salary_history`, `check_ins`, `accomplishments`, `employment_state`, `review_cycles` |

---

## Entity Relationship Diagram

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                              DISCOVER MODULE                                 │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                             │
│  ┌──────────────┐    ┌──────────────┐    ┌──────────────┐                  │
│  │   RIASEC     │    │    OCEAN     │    │   Jungian    │                  │
│  │  Assessment  │    │  Assessment  │    │  Assessment  │                  │
│  └──────┬───────┘    └──────┬───────┘    └──────┬───────┘                  │
│         │                   │                   │                          │
│         └───────────────────┼───────────────────┘                          │
│                             │                                              │
│                             ▼                                              │
│                    ┌────────────────┐                                      │
│                    │  UserProfile   │◄─────────────────────────────────┐   │
│                    │ (riasecScores) │                                  │   │
│                    └────────────────┘                                  │   │
│                                                                        │   │
└────────────────────────────────────────────────────────────────────────│───┘
                                                                         │
┌────────────────────────────────────────────────────────────────────────│───┐
│                              PREPARE MODULE                            │   │
├────────────────────────────────────────────────────────────────────────│───┤
│                                                                        │   │
│  ┌────────────────┐         ┌────────────────┐                        │   │
│  │  UserProfile   │────────►│ WorkExperience │                        │   │
│  │   (Prepare)    │  1:N    │   (Repository) │                        │   │
│  └───────┬────────┘         └───────┬────────┘                        │   │
│          │                          │                                  │   │
│          │                          │ contains                         │   │
│          │                          ▼                                  │   │
│          │                  ┌────────────────┐                        │   │
│          │                  │    Project     │                        │   │
│          │                  │QuantMetric    │                        │   │
│          │                  └────────────────┘                        │   │
│          │                                                             │   │
│          │ generates                                                   │   │
│          ▼                                                             │   │
│  ┌────────────────┐                                                    │   │
│  │ ResumeVariant  │                                                    │   │
│  │  (per role)    │                                                    │   │
│  └────────────────┘                                                    │   │
│                                                                        │   │
│  ┌────────────────┐                                                    │   │
│  │StoredFileVariant│                                                   │   │
│  │  (uploaded)    │◄─────────  PDF/DOCX/MD files                      │   │
│  └────────────────┘                                                    │   │
│                                                                        │   │
└────────────────────────────────────────────────────────────────────────│───┘
                                                                         │
┌────────────────────────────────────────────────────────────────────────│───┐
│                              PROSPECT MODULE                           │   │
├────────────────────────────────────────────────────────────────────────│───┤
│                                                                        │   │
│  ┌────────────────┐         ┌────────────────┐                        │   │
│  │ JobApplication │────────►│  StatusChange  │                        │   │
│  │   (Pipeline)   │  1:N    │   (History)    │                        │   │
│  └───────┬────────┘         └────────────────┘                        │   │
│          │                                                             │   │
│          ├──────────────────┬──────────────────┐                      │   │
│          │                  │                  │                       │   │
│          ▼                  ▼                  ▼                       │   │
│  ┌────────────┐     ┌────────────┐     ┌────────────┐                 │   │
│  │ JobContact │     │JobDocument │     │JobAnalysis │                 │   │
│  │   (1:N)    │     │   (1:N)    │     │   (1:1)    │                 │   │
│  └────────────┘     └────────────┘     └────────────┘                 │   │
│                                                                        │   │
│          │ references                                                  │   │
│          ▼                                                             │   │
│  ┌────────────────┐                                                    │   │
│  │ BlsMarketData  │◄───────────────────────────────────────────────────┘   │
│  │  (cached BLS)  │                                                        │
│  └────────────────┘                                                        │
│                                                                             │
│  ┌────────────────┐                                                        │
│  │PipelineSettings│                                                        │
│  │ (user config)  │                                                        │
│  └────────────────┘                                                        │
│                                                                             │
└─────────────────────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────────────────────┐
│                              PROSPER MODULE                                  │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                             │
│  ┌────────────────┐                                                        │
│  │EmploymentState │                                                        │
│  │  (current job) │                                                        │
│  └────────────────┘                                                        │
│                                                                             │
│  ┌────────────────┐         ┌────────────────┐                             │
│  │ SalaryHistory  │────────►│  SalaryEntry   │                             │
│  │   (tracker)    │  1:N    │   (per year)   │                             │
│  └───────┬────────┘         └────────────────┘                             │
│          │                                                                  │
│          │ compares to                                                      │
│          ▼                                                                  │
│  ┌────────────────┐                                                        │
│  │MarketBenchmark │                                                        │
│  │  (BLS data)    │                                                        │
│  └────────────────┘                                                        │
│                                                                             │
│  ┌────────────────┐         ┌────────────────┐                             │
│  │QuarterlyCheckIn│         │Accomplishment  │                             │
│  │  (journal)     │         │   Entry        │                             │
│  └────────────────┘         └────────────────┘                             │
│                                                                             │
│  ┌────────────────┐         ┌────────────────┐                             │
│  │  ReviewCycle   │────────►│  SelfReview    │                             │
│  │   (360)        │  1:1    │                │                             │
│  └───────┬────────┘         └────────────────┘                             │
│          │                                                                  │
│          │ 1:N                                                              │
│          ▼                                                                  │
│  ┌────────────────┐         ┌────────────────┐                             │
│  │ExternalFeedback│         │ AccoladeEntry  │                             │
│  │  (from others) │         │  (recognition) │                             │
│  └────────────────┘         └────────────────┘                             │
│                                                                             │
└─────────────────────────────────────────────────────────────────────────────┘
```

---

## Primary Entities

### 1. UserProfile (Prospect)

**Storage:** `localStorage['tenure_prospect_profile']`  
**Schema:** `src/schemas/pipeline.schema.ts` → `UserProfile`

```typescript
interface UserProfile {
  id: string;

  // Basic info
  name: string;
  email?: string;
  phone?: string;
  primaryOccupation?: string; // Target job title
  location?: string;
  geolocation?: {
    city?: string;
    state?: string;
    country?: string;
    timezone?: string;
  };
  locationPreferences?: UserLocationPreference;
  targetOccupations?: { socCode: string; title: string }[];
  linkedIn?: string;
  portfolio?: string;

  // Resume content
  summary?: string;
  experiences: WorkExperience[];
  education: Education[];
  skills: string[];
  certifications: string[];
  rawResumeText?: string;
  extractedKeywords: string[];

  // Assessment results (from Discover)
  riasecScores?: Record<string, number>; // R, I, A, S, E, C
  dominantTypes?: string[];

  // Metadata
  createdAt: Date;
  updatedAt: Date;
  syncVersion: number;
}
```

**Relationships:**

- `experiences[]` → Contains `WorkExperience` entities
- `education[]` → Contains `Education` entities
- `riasecScores` ← Populated from Discover module assessments
- Referenced by `JobApplication.documents[]` for resume variants

---

### 2. JobApplication

**Storage:** `localStorage['tenure_prospect_applications']`  
**Schema:** `src/schemas/pipeline.schema.ts` → `JobApplication`

```typescript
interface JobApplication {
  id: string;

  // Job details
  companyName: string;
  roleName: string;
  jobUrl?: string;
  jobPostingText?: string;
  location?: string;
  locationType?: 'remote' | 'hybrid' | 'onsite';
  salary?: SalaryRange;
  department?: string;

  // Pipeline state
  status: ApplicationStatus;
  statusHistory: StatusChange[];
  rejectedAtStatus?: ApplicationStatus;

  // Timing & Aging
  savedAt: Date;
  appliedAt?: Date;
  lastActivityAt: Date;
  followUpDue?: Date;

  // Notification & Snooze
  snoozedUntil?: Date;
  snoozeHistory?: SnoozeEntry[];

  // Analysis results
  analysis?: JobAnalysis;
  criteriaScores: { criterionId: string; score: number; note?: string }[];

  // RIASEC integration
  riasecFitScore?: number;
  matchedRiasecTypes?: string[];

  // BLS Market Data
  socCode?: string;
  blsMarketData?: BlsMarketData;

  // User content
  notes: string;
  contacts: JobContact[];
  documents: JobDocument[];

  // Sync
  createdAt: Date;
  updatedAt: Date;
  syncVersion: number;
}
```

**Relationships:**

- `statusHistory[]` → Contains `StatusChange` records
- `contacts[]` → Contains `JobContact` entities
- `documents[]` → Contains `JobDocument` entities
- `analysis` → Contains `JobAnalysis` with requirement matches
- `blsMarketData` → Cached `BlsMarketData` from BLS API

**Status Flow:**

```
saved → applied → screening → interviewing → offered → accepted
                                                    ↘ rejected
                                          ↘ withdrawn
```

---

### 3. SalaryHistory (Prosper)

**Storage:** `localStorage['tenure_prosper_salary_history']`  
**Schema:** `src/schemas/tenure.ts` → `SalaryHistory`

```typescript
interface SalaryHistory {
  userId: string;
  entryMode: 'yearly' | 'range';
  yearlyEntries: SalaryEntry[];
  rangeEntries: SalaryRange[];
  benchmarks: Record<string, MarketBenchmark>; // keyed by SOC code
  showTotalComp: boolean;
  comparisonEnabled: boolean;
  lastUpdated: Date;
}

interface SalaryEntry {
  id: string;
  userId: string;
  year: number;
  baseSalary: number;
  totalCompensation: number;
  company: string;
  title: string;
  socCode?: string;
  notes?: string;
  createdAt: Date;
  updatedAt: Date;
}

interface MarketBenchmark {
  socCode: string;
  occupationTitle: string;
  percentile10: number;
  percentile25: number;
  median: number;
  percentile75: number;
  percentile90: number;
  fetchedAt: Date;
}
```

**Relationships:**

- `yearlyEntries[]` → Contains `SalaryEntry` records
- `benchmarks{}` → Contains `MarketBenchmark` data keyed by SOC code
- Links to BLS API data for market comparison

---

### 4. QuarterlyCheckIn (Prosper)

**Storage:** `localStorage['tenure_prosper_check_ins']`  
**Schema:** `src/schemas/tenure.ts` → `QuarterlyCheckIn`

```typescript
interface QuarterlyCheckIn {
  id: string;
  userId: string;
  quarter: string; // "2026-Q1"

  // Mood & satisfaction
  overallMood: MoodLevel; // 1-5
  jobSatisfaction: number; // 1-10
  workLifeBalance: number; // 1-10

  // Reflection
  wins: string[];
  challenges: string[];
  learnings: string[];
  goalsForNextQuarter: string[];

  // Private notes (never exported)
  privateNotes?: string;

  // Status
  isDraft: boolean;
  completedAt?: Date;

  // Metadata
  createdAt: Date;
  updatedAt: Date;
}
```

---

### 5. AccomplishmentEntry (Prosper)

**Storage:** `localStorage['tenure_prosper_accomplishments']`  
**Schema:** `src/schemas/tenure.ts` → `AccomplishmentEntry`

```typescript
interface AccomplishmentEntry {
  id: string;
  userId: string;
  quarter: string;

  // Content
  title: string;
  description: string;
  type: AccomplishmentType; // 'project' | 'skill' | 'recognition' | 'metric' | 'other'

  // Quantifiable impact
  metrics?: QuantifiableMetric[];

  // Context
  company?: string;
  role?: string;
  skills: string[];

  // Visibility
  isHighlight: boolean; // Featured accomplishment

  createdAt: Date;
}

interface QuantifiableMetric {
  id: string;
  label: string;
  value: number;
  unit: string;
  context?: string;
}
```

---

### 6. ReviewCycle (Prosper)

**Storage:** `localStorage['tenure_prosper_review_cycles']`  
**Schema:** `src/schemas/tenure.ts` → `ReviewCycle`

```typescript
interface ReviewCycle {
  id: string;
  userId: string;

  // Cycle info
  name: string; // "2026 Annual Review"
  period: string; // "2025-Q1 to 2025-Q4"
  company: string;

  // Review components
  selfReviewId?: string; // FK → SelfReview
  externalFeedbackIds: string[]; // FK → ExternalFeedback[]

  // Tracking
  feedbackRequestsSent: number;
  feedbackReceived: number;
  status: 'draft' | 'collecting' | 'complete';

  // Metadata
  createdAt: Date;
  updatedAt: Date;
}

interface ExternalFeedback {
  id: string;
  token: string; // For anonymous feedback links
  reviewCycleId: string;

  // Source
  source: 'manager' | 'peer' | 'report' | 'stakeholder' | 'other';
  relationship: string;

  // Content
  responses: Record<string, string>;
  strengths: string;
  areasForImprovement: string;

  // Privacy
  isAnonymous: boolean;

  // Status
  submittedAt?: Date;
  viewedByUser: boolean;

  createdAt: Date;
}
```

---

### 7. Assessment Entities (Discover)

**Storage:** `localStorage['tenure_discover_*']`  
**Schema:** `src/schemas/tenure.schema.ts` → `AssessmentSchema`

```typescript
interface Assessment {
  id: string;
  userId: string;
  type: 'riasec' | 'ocean' | 'jungian' | 'strengths' | 'values' | 'work-style';
  questions: {
    id: string;
    question: string;
    answer: any;
  }[];
  completedAt: Date;
  results: Record<string, any>;
}

// RIASEC scores
interface RiasecScores {
  R: number; // Realistic
  I: number; // Investigative
  A: number; // Artistic
  S: number; // Social
  E: number; // Enterprising
  C: number; // Conventional
}

// OCEAN scores
interface OceanScores {
  O: number; // Openness
  C: number; // Conscientiousness
  E: number; // Extraversion
  A: number; // Agreeableness
  N: number; // Neuroticism
}
```

---

## Enrichment Session (Prepare — Resume Wizard v2)

The `EnrichmentSession` schema was introduced in v2 of the Resume Wizard to support the **Qualify & Enrich** step between Gap Analysis and AI Mutation.

### EnrichmentGap

```typescript
interface EnrichmentGap {
  id: string;
  requirementText: string;
  category: 'skill' | 'experience' | 'certification' | 'education' | 'tool' | 'other';
  status: 'unverified' | 'confirmed_met' | 'confirmed_missing' | 'user_enriched';
  userAnswer?: string;
  enrichmentTarget?: {
    type: 'experience_bullet' | 'skill' | 'certification' | 'summary' | 'project';
    experienceId?: string;
  };
  createdAt: Date;
  updatedAt: Date;
}
```

| Field | Description |
|-------|-------------|
| `requirementText` | The raw job description requirement that triggered this gap |
| `category` | Inferred category (skill, experience, certification, education, tool, other) |
| `status` | Current qualification state |
| `userAnswer` | User-provided enrichment detail (e.g., "Built RAG pipeline at Acme Corp, 2024") |
| `enrichmentTarget` | Where the answer should be injected into the resume |

### EnrichmentSession

```typescript
interface EnrichmentSession {
  id: string;
  gaps: EnrichmentGap[];
  strategy: 'standard' | 'cv' | 'force';
  createdAt: Date;
  updatedAt: Date;
}
```

### WizardSession Integration

`WizardSession` now includes:
- `currentWizardStep: 'qualifying'` — the new step between gap analysis and AI mutation
- `enrichmentSession?: EnrichmentSession` — persisted qualification state in IndexedDB

### Data Flow

```
GapAnalysis + ParsedRequirements
    |
    v
buildEnrichmentSession()  →  EnrichmentSession (gaps[])
    |
    v
User qualifies each gap (Yes / No / Add Detail)
    |
    v
applyEnrichmentToMasterResume()  →  enriched MasterResume copy
    |
    v
AI mutation receives enriched resume → more accurate tailoring
    |
    v
TrackChangesDiffView shows redline diff → user accepts/rejects/edits
```

---

## Stored File Variants (v2.1)

**Storage:** IndexedDB `tenure:file:blobs` (blobs) + `tenure:prepare:data` (metadata)

`StoredFileVariant` allows users to upload and store PDF, DOCX, DOC, Markdown, and TXT files directly in the browser. Unlike AI-generated `ResumeVariant` objects, stored files are raw documents that users have already created externally.

### Use Cases

- Store cover letters for specific companies
- Archive different versions of your resume created in external tools
- Keep reference documents (certifications, transcripts)
- Organize application materials by job/company

### Schema

```typescript
interface StoredFileVariant {
  id: string;
  masterResumeId?: string;  // Optional link to master
  name: string;               // User-defined display name
  description?: string;

  // File metadata
  fileName: string;           // Original filename
  fileType: 'pdf' | 'docx' | 'doc' | 'md' | 'txt';
  fileSize: number;          // Bytes
  mimeType: string;

  // Content (optional extracted text)
  extractedText?: string;

  // Target context for organization
  targetRole?: string;
  targetCompany?: string;
  tags: string[];            // User-defined tags

  // Blob storage reference
  blobStorageKey: string;    // Key in `tenure:file:blobs`

  createdAt: Date;
  updatedAt: Date;
}
```

### Storage Architecture

Stored files use a split-storage approach:

1. **Metadata** stored in `tenure:prepare:data` IndexedDB store (synced across devices)
2. **Binary blobs** stored in `tenure:file:blobs` IndexedDB store (device-local)

This design allows metadata to sync across devices via TACoSync, while blobs remain local to avoid bandwidth/storage issues. Users re-download files when switching devices.

### Data Protection

- **Backup before deletion**: Blob is backed up before removal (see `store-idb.ts`)
- **10MB file size limit**: Prevents storage quota issues
- **Validation**: File types and MIME types are validated on upload
- **Graceful degradation**: If blob missing, shows metadata with "Download unavailable" state

---

## Storage Keys Reference

| Key                                         | Contents                      | Module   |
| ------------------------------------------- | ----------------------------- | -------- |
| `tenure_discover_answers`                   | Assessment question responses | Discover |
| `tenure_discover_riasec_scores`             | RIASEC results                | Discover |
| `tenure_discover_ocean_scores`              | OCEAN results                 | Discover |
| `tenure_discover_jungian_scores`            | Jungian results               | Discover |
| `tenure_prepare_profile`                    | Resume profile data           | Prepare  |
| `tenure_prepare_experiences`                | Work experience repository    | Prepare  |
| `tenure_prepare_resume_variants`            | Generated resume variants     | Prepare  |
| `tenure_prepare_stored_files`               | Uploaded file metadata        | Prepare  |
| `tenure_prospect_profile`                   | Job seeker profile            | Prospect |
| `tenure_prospect_applications`              | JobApplication[]              | Prospect |
| `tenure_prospect_settings`                  | PipelineSettings              | Prospect |
| `tenure_prospect_notification_interactions` | Notification state            | Prospect |
| `tenure_prosper_user_id`                    | User identifier               | Prosper  |
| `tenure_prosper_salary_history`             | SalaryHistory                 | Prosper  |
| `tenure_prosper_check_ins`                  | QuarterlyCheckIn[]            | Prosper  |
| `tenure_prosper_accomplishments`            | AccomplishmentEntry[]         | Prosper  |
| `tenure_prosper_employment_state`           | EmploymentState               | Prosper  |
| `tenure_prosper_review_cycles`              | ReviewCycle[]                 | Prosper  |
| `tenure_prosper_self_reviews`               | SelfReview[]                  | Prosper  |
| `tenure_prosper_external_feedback`          | ExternalFeedback[]            | Prosper  |
| `tenure_prosper_accolades`                  | AccoladeEntry[]               | Prosper  |

---

## Cross-Module Data Flow

### RIASEC → Prospect Integration

```
1. User completes RIASEC assessment in Discover
2. Results stored in tenure_discover_riasec_scores
3. UserProfile.riasecScores populated
4. When adding JobApplication:
   - Job posting analyzed for RIASEC fit
   - riasecFitScore calculated
   - matchedRiasecTypes populated
5. Pipeline can filter/sort by RIASEC fit
```

### Resume → Application Integration

```
1. User builds resume in Prepare
2. WorkExperiences stored in repository
3. Resume variants generated for specific roles
4. When applying to job in Prospect:
   - Link JobDocument to resume variant
   - Track which version sent to which company
```

### BLS Market Data Flow

```
1. User adds job with SOC code (Prospect)
2. System fetches BLS data for occupation
3. BlsMarketData cached on JobApplication
4. In Prosper:
   - SalaryEntry linked to SOC code
   - MarketBenchmark fetched and cached
   - Percentile comparison calculated
```

---

## Migration Considerations

When modifying Tenure schemas:

1. **Check all modules** - Changes may affect multiple stores
2. **Version storage** - Use syncVersion field for conflict resolution
3. **Migrate existing data** - Never silently drop fields
4. **Update AGENTS.md** - Document new localStorage keys

### Example Migration

```typescript
// In store initialization
function migrateV1toV2(data: any): CurrentType {
  return {
    ...data,
    // Add new required fields with defaults
    newField: data.newField ?? defaultValue,
    // Transform changed fields
    renamedField: data.oldFieldName,
  };
}
```

---

## See Also

- **AGENTS.md** - Instructions for AI agents
- **VISION.md** - Tenure philosophy and goals
- **SYNC_INTEGRATION.md** - Multi-device sync
- **pipeline.schema.ts** - Full Prospect schema
- **tenure.schema.ts** - Prosper schema definitions
