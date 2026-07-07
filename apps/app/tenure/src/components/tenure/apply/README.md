# Apply Module - Agentic Job Application System

Premium agentic features for Tenure, cloning career-ops patterns into a token-gated experience.

## Overview

The Apply module provides:

- **Portal Scanner**: 3-level job discovery (Playwright → ATS API → WebSearch)
- **6-Block Evaluation**: Deep JD analysis (A-F framework)
- **ATS PDF Generation**: Keyword-optimized resumes with 6 archetypes
- **Batch Processing**: Parallel operations with checkpoint/resume
- **Credit System**: Hybrid tier + token model

## Architecture

```
apply/
├── README.md                     # This file
├── store.ts                      # Main state management
├── stores/
│   └── credits.store.ts          # Credit/token tracking
├── services/
│   ├── evaluation.service.ts     # 6-block evaluation
│   ├── portal-scanner.service.ts # 3-level job discovery
│   ├── ats-pdf.service.ts        # ATS-optimized PDF generation
│   └── batch-processor.service.ts # Parallel processing
├── components/
│   ├── CreditMeter.tsx           # Credit balance display
│   ├── EvaluationCard.tsx        # Compact evaluation summary
│   └── SixBlockView.tsx          # Full 6-block display
└── utils/
    ├── credit-gate.ts            # Credit gating utilities
    └── use-credit-gate.ts        # SolidJS hook
```

## Features

### 1. Portal Scanner (3-Level Discovery)

Scans company career pages using cascading discovery:

**Level 1: Playwright Direct**

- Custom career pages & SPAs
- DOM parsing for job listings
- ~30s per scan

**Level 2: ATS API**

- Greenhouse, Lever, Ashby public APIs
- Structured, reliable data
- ~5s per scan

**Level 3: WebSearch Broad**

- Search engine APIs
- Broad discovery fallback
- ~15s per scan

**Usage:**

```typescript
import { portalScannerService, prepareScanConfig } from './services/portal-scanner.service';

const target: ScanTarget = {
  id: 'target-1',
  companyName: 'Anthropic',
  portalUrl: 'https://boards.greenhouse.io/anthropic',
  portalType: 'greenhouse',
  isActive: true,
  createdAt: new Date(),
};

const config = prepareScanConfig(target, {
  sources: ['greenhouse_api', 'websearch_broad'],
  dedupeAgainstHistory: true,
});

const result = await portalScannerService.scan(config);
console.log(`Found ${result.jobs.length} jobs`);
```

### 2. 6-Block Evaluation (A-F Framework)

Deep analysis of job fit:

**Block A: Role Summary**

- Level estimate (IC4, Staff, Senior Manager)
- Key responsibilities
- Red flags & green flags

**Block B: CV Match**

- Overall score (0-100)
- Strong matches with exact resume line citations
- Gap analysis with mitigation strategies
- Transferable skills

**Block C: Level Strategy**

- Target level vs current estimate
- Negotiation levers
- Leveling advice
- Title variants

**Block D: Comp Research**

- Base salary range (low/mid/high)
- Total comp range
- Negotiation range (floor/target/stretch)
- Market position (above/at/below)
- Data sources

**Block E: Personalization Plan**

- Company intel (news, tech stack, culture)
- Tailoring recommendations (summary hook, keywords, experiences)
- Connection opportunities (LinkedIn search, referrers)

**Block F: Interview Prep**

- STAR stories mapped to requirements
- Likely interview questions with approaches
- Questions to ask them
- Reflection prompts

**Usage:**

```typescript
import { evaluationService, prepareEvaluationRequest } from './services/evaluation.service';

const request = prepareEvaluationRequest(
  jobId,
  'Senior AI Engineer',
  'Anthropic',
  jobDescriptionText,
  masterResume,
  { quickMode: false }
);

const evaluation = await evaluationService.evaluate(request);
console.log(`Fit Score: ${evaluation.fitScore}`);
console.log(`Recommendation: ${evaluation.recommendation}`);
```

### 3. ATS PDF Generation

Generate ATS-optimized PDFs with keyword injection and archetype framing.

**6 Archetypes:**

1. **AI Platform** - Production systems, observability, evals
2. **Agentic Workflows** - Orchestration, HITL, reliability
3. **Technical PM** - Discovery, PRDs, metrics
4. **Solutions Architect** - System design, enterprise integrations
5. **FDE** - Fast delivery, client-facing
6. **Transformation Lead** - Change management, adoption

**Usage:**

```typescript
import { atsPDFService, prepareATSPDFConfig, recommendArchetype } from './services/ats-pdf.service';

const keywords = extractKeywordsFromJD(jobDescription);
const archetype = recommendArchetype(keywords);

const config = prepareATSPDFConfig(resumeData, {
  archetype,
  targetKeywords: keywords,
  template: 'modern',
  optimizeForATS: true,
});

const result = await atsPDFService.generatePDF(config);
console.log(`ATS Score: ${result.atsScore}`);
console.log(`Keywords: ${result.keywordsIncluded.length}/${keywords.length}`);
```

### 4. Batch Processing

Parallel execution with checkpoint/resume for bulk operations.

**Features:**

- Concurrency control (default: 3 workers)
- Checkpoint/resume on failure
- 20% batch discount on credits
- Progress streaming (SSE)

**Usage:**

```typescript
import { batchProcessorService, prepareBatchConfig } from './services/batch-processor.service';

const items = discoveredJobs.map((job) => ({
  jobId: job.id,
  jobTitle: job.title,
  company: job.company,
  jobDescriptionText: job.jobDescriptionText,
}));

const config = prepareBatchConfig('evaluate', items, {
  concurrency: 5,
  creditsAvailable: 100,
});

const batch = await batchProcessorService.startBatch(config);

// Stream progress
batchProcessorService.streamBatchProgress(
  batch.id,
  (progress) => console.log(`${progress.progress}% complete`),
  (completedBatch) => console.log('Done!'),
  (error) => console.error(error)
);
```

### 5. Credit System

Hybrid tier + token model with usage tracking.

**Tiers:**
| Tier | Monthly Credits | Features |
|------|-----------------|----------|
| Free | 10 | Quick eval, resume mutation |
| Starter | 50 | + Full eval, cover letters |
| Pro | 200 | + Portal scan, ATS PDF, batches |
| Enterprise | Unlimited | All features |

**Credit Costs:**
| Operation | Credits |
|-----------|---------|
| Portal Scan | 1 |
| Quick Eval (A+B) | 1 |
| Full Eval (A-F) | 3 |
| Resume Mutation | 2 |
| Cover Letter | 2 |
| ATS PDF Export | 1 |
| Batch Discount | -20% |

**Usage:**

```typescript
import { useCreditGate } from './utils/use-credit-gate';

const creditGate = useCreditGate();

// Check affordability
if (!creditGate.canAfford('job_evaluation')) {
  creditGate.promptUpgrade('job_evaluation');
  return;
}

// Gate operation
await creditGate.gateJobEvaluation(
  async () => {
    return evaluationService.evaluate(request);
  },
  jobId,
  false
);
```

## State Management

### applyStore

Central state for scans, evaluations, and batches.

**Key Actions:**

```typescript
import { applyStore } from './store';

// Scan targets
applyStore.addScanTarget({ companyName: 'Anthropic', ... });
applyStore.updateScanTarget(targetId, { isActive: false });

// Discovered jobs
applyStore.addDiscoveredJobs(jobs);
applyStore.markAsEvaluated(jobId, evaluationId);
applyStore.addToPipeline(jobId, applicationId);

// Evaluations
applyStore.setEvaluation(evaluation);
const eval = applyStore.getEvaluation(jobId);

// Batches
applyStore.addBatch(batch);
applyStore.updateBatch(batchId, { status: 'completed' });

// Queries
const unevaluated = applyStore.getUnevaluatedJobs();
const bookmarked = applyStore.getBookmarkedJobs();
```

### creditsStore

Credit balance and usage tracking.

**Key Actions:**

```typescript
import { creditsStore } from './stores/credits.store';

// Balance queries
const available = creditsStore.getAvailableCredits();
const canAfford = creditsStore.canAfford('job_evaluation', 5);
const hasFeature = creditsStore.hasFeatureAccess('batch');

// Credit operations
const opId = creditsStore.reserveCredits(operationId, 3);
creditsStore.confirmUsage(operationId);
creditsStore.cancelReservation(operationId);

// Tier management
creditsStore.setTier('pro');
creditsStore.addBonusCredits(50, 'Referral bonus');
```

## UI Components

### CreditMeter

Displays credit balance with tier badge and usage summary.

```tsx
import { CreditMeter } from './components/CreditMeter';

<CreditMeter showDetails={true} currentTheme={theme} onUpgradeClick={() => showUpgradeModal()} />;
```

### EvaluationCard

Compact evaluation summary card.

```tsx
import { EvaluationCard } from './components/EvaluationCard';

<EvaluationCard
  evaluation={evaluation}
  onClick={() => viewDetails(evaluation.jobId)}
  onApply={() => applyToJob(evaluation.jobId)}
  onDismiss={() => dismissJob(evaluation.jobId)}
  currentTheme={theme}
/>;
```

### SixBlockView

Full 6-block evaluation display with block navigation.

```tsx
import { SixBlockView } from './components/SixBlockView';

<SixBlockView
  evaluation={evaluation}
  onClose={() => closeModal()}
  onAddToPipeline={() => addToPipeline(evaluation.jobId)}
  currentTheme={theme}
/>;
```

## Integration Examples

### Integrating Credit Gating into Prepare Module

```typescript
// In PrepareApp.tsx or MutationPanel.tsx
import { useCreditGate } from '../apply/utils/use-credit-gate';

const creditGate = useCreditGate();

const handleMutateClick = async (params: MutationParams) => {
  // Check before attempting
  if (!creditGate.canAfford('resume_mutation')) {
    creditGate.promptUpgrade('resume_mutation');
    return;
  }

  setIsLoading(true);

  try {
    // Wrap mutation with credit gating
    const result = await creditGate.gateResumeMutation(async () => {
      const request = prepareMutationRequest(resume, params);
      return await mutationService.mutateResume(request);
    }, variantId);

    setMutationResult(result);
  } catch (error) {
    if (error instanceof InsufficientCreditsError) {
      creditGate.promptUpgrade('resume_mutation');
    } else {
      setError(error.message);
    }
  } finally {
    setIsLoading(false);
  }
};
```

### Adding Evaluation to Pipeline Job Detail

```typescript
// In JobDetailSidebar.tsx
import { applyStore } from '../apply/store';
import { EvaluationBadge } from '../apply/components/EvaluationCard';

const evaluation = () => applyStore.getEvaluation(job().id);

<Show when={evaluation()}>
  <EvaluationBadge
    fitScore={evaluation()!.fitScore}
    recommendation={evaluation()!.recommendation}
    currentTheme={theme}
  />
</Show>
```

## API Endpoints Required

The following backend endpoints need to be implemented:

```
POST /api/apply/scan                    # Execute portal scan
POST /api/apply/scan/source/:source     # Scan with specific source
POST /api/apply/scan/detect             # Detect portal type

POST /api/apply/evaluate                # Full 6-block evaluation
POST /api/apply/evaluate/stream         # Streaming evaluation (SSE)
POST /api/apply/:evalId/block/:block    # Regenerate specific block

POST /api/apply/ats-pdf                 # Generate ATS PDF
POST /api/apply/ats-pdf/analyze         # Analyze ATS compatibility
GET  /api/apply/ats-pdf/archetypes      # List archetypes
GET  /api/apply/ats-pdf/archetypes/:id  # Get archetype profile

POST /api/apply/batch                   # Start batch job
POST /api/apply/batch/:id/resume        # Resume paused batch
POST /api/apply/batch/:id/pause         # Pause batch
POST /api/apply/batch/:id/cancel        # Cancel batch
GET  /api/apply/batch/:id/status        # Get batch status
GET  /api/apply/batch/:id/stream        # Stream batch progress (SSE)
```

## Data Persistence

All data is persisted to localStorage with automatic sync:

**Storage Keys:**

- `tenure_apply_credits` - Credit balance and usage history
- `tenure_apply_scan_targets` - Scan targets
- `tenure_apply_scan_history` - Scanned job dedupe keys
- `tenure_apply_discovered_jobs` - Discovered jobs
- `tenure_apply_evaluations` - Job evaluations
- `tenure_apply_batches` - Batch jobs

**Features:**

- Auto-save on state changes
- Backup versioning (via `saveWithBackup`)
- Cross-tab sync (via storage events)
- Export/import for data portability

## Next Steps

1. **Backend Implementation**: Create API endpoints for services
2. **ApplyApp.tsx**: Main app component with routing
3. **Additional Components**:
   - `ScannerConfig.tsx` - Portal scanner configuration
   - `ScanResultsList.tsx` - Discovered jobs list
   - `BatchDashboard.tsx` - Batch operation management
4. **Integration**: Wire Apply module into Tenure navigation
5. **Testing**: Unit tests for services and stores
6. **Documentation**: API documentation and user guide

## Credits

Inspired by [career-ops](https://github.com/user/career-ops) (740+ jobs evaluated, 100+ tailored CVs).

---

Copyright © 2025 Thoughtful App Co. and Erikk Shupp. All rights reserved.
