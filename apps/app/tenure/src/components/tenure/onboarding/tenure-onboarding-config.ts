/**
 * Tenure Onboarding Configuration
 *
 * Defines all onboarding steps, walkthrough sequences, milestones,
 * and premium spotlights specific to the Tenure app.
 *
 * Tenure has 4 main tabs: Discover, Prepare, Prospect, Prosper.
 * Each tab gets a first-visit walkthrough modal. Sub-views within
 * Prospect and Prosper get domain-specific walkthroughs.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import type {
  OnboardingConfig,
  OnboardingStep,
  MilestoneDefinition,
} from '@shared/ui';
import { getTacoSyncEngine } from '@shared/sync'

// =============================================================================
// STEP IDS (constants for referencing across files)
// =============================================================================

export const TENURE_STEPS = {
  // Discover walkthrough
  DISCOVER_WALKTHROUGH: 'tenure-discover-walkthrough',

  // Prepare walkthrough
  PREPARE_WALKTHROUGH: 'tenure-prepare-walkthrough',

  // Prospect walkthroughs
  PROSPECT_DASHBOARD_WALKTHROUGH: 'tenure-prospect-dashboard-walkthrough',
  PROSPECT_PIPELINE_WALKTHROUGH: 'tenure-prospect-pipeline-walkthrough',
  PROSPECT_INSIGHTS_WALKTHROUGH: 'tenure-prospect-insights-walkthrough',

  // Prosper walkthroughs
  PROSPER_DASHBOARD_WALKTHROUGH: 'tenure-prosper-dashboard-walkthrough',
  PROSPER_WORTH_WALKTHROUGH: 'tenure-prosper-worth-walkthrough',
  PROSPER_JOURNAL_WALKTHROUGH: 'tenure-prosper-journal-walkthrough',
  PROSPER_REVIEWS_WALKTHROUGH: 'tenure-prosper-reviews-walkthrough',

  // Apply walkthrough
  APPLY_WALKTHROUGH: 'tenure-apply-walkthrough',

  // Milestones
  FIRST_ASSESSMENT: 'tenure-milestone-first-assessment',
  ALL_ASSESSMENTS: 'tenure-milestone-all-assessments',
  FIRST_RESUME: 'tenure-milestone-first-resume',
  FIRST_JOB: 'tenure-milestone-first-job',
  FIVE_JOBS: 'tenure-milestone-five-jobs',
  FIRST_SALARY_ENTRY: 'tenure-milestone-first-salary-entry',
  FIRST_BULK_APPLY: 'tenure-milestone-first-bulk-apply',

  // Premium spotlights
  PREMIUM_AI_RESUME: 'tenure-premium-ai-resume',
  PREMIUM_SYNC: 'tenure-premium-sync',
} as const;

// =============================================================================
// ONBOARDING TARGET IDS (data-onboarding-id values on UI elements)
// =============================================================================

export const TENURE_TARGETS = {
  // Discover targets
  DISCOVER_PROGRESS: 'tenure-discover-progress',
  DISCOVER_ASSESSMENT_GRID: 'tenure-discover-assessment-grid',
  DISCOVER_RIASEC_CARD: 'tenure-discover-riasec-card',
  DISCOVER_OCEAN_CARD: 'tenure-discover-ocean-card',
  DISCOVER_JUNGIAN_CARD: 'tenure-discover-jungian-card',

  // Prepare targets
  PREPARE_UPLOAD: 'tenure-prepare-upload',
  PREPARE_TABS: 'tenure-prepare-tabs',
  PREPARE_REVIEW: 'tenure-prepare-review',
  PREPARE_WIZARD: 'tenure-prepare-wizard',
  PREPARE_REPOSITORY: 'tenure-prepare-repository',

  // Prospect Dashboard targets
  PROSPECT_STATS_GRID: 'tenure-prospect-stats-grid',
  PROSPECT_RECENT_ACTIVITY: 'tenure-prospect-recent-activity',
  PROSPECT_QUICK_ACTIONS: 'tenure-prospect-quick-actions',
  PROSPECT_LABOR_MARKET: 'tenure-prospect-labor-market',

  // Prospect Pipeline targets
  PIPELINE_ADD_JOB: 'tenure-pipeline-add-job',
  PIPELINE_IMPORT: 'tenure-pipeline-import',
  PIPELINE_VIEW_TOGGLE: 'tenure-pipeline-view-toggle',
  PIPELINE_SEARCH: 'tenure-pipeline-search',
  PIPELINE_SORT: 'tenure-pipeline-sort',
  PIPELINE_BOARD: 'tenure-pipeline-board',

  // Prospect Insights targets
  INSIGHTS_FLOW: 'tenure-insights-flow',
  INSIGHTS_ANALYTICS: 'tenure-insights-analytics',
  INSIGHTS_TRENDS: 'tenure-insights-trends',

  // Prosper Dashboard targets
  PROSPER_SIDEBAR: 'tenure-prosper-sidebar',
  PROSPER_CONTENT: 'tenure-prosper-content',

  // Prosper Your Worth targets
  WORTH_ADD_SALARY: 'tenure-worth-add-salary',
  WORTH_CHART_TABS: 'tenure-worth-chart-tabs',
  WORTH_CHART: 'tenure-worth-chart',

  // Prosper Journal targets
  JOURNAL_ACTIONS: 'tenure-journal-actions',
  JOURNAL_TIMELINE: 'tenure-journal-timeline',

  // Prosper Reviews / 360 targets
  REVIEWS_TABS: 'tenure-reviews-tabs',
  REVIEWS_CYCLES: 'tenure-reviews-cycles',
  REVIEWS_SELF_REVIEW: 'tenure-reviews-self-review',
  REVIEWS_FEEDBACK: 'tenure-reviews-feedback',
  REVIEWS_ACCOLADES: 'tenure-reviews-accolades',

  // Apply targets
  APPLY_SEARCH: 'tenure-apply-search',
  APPLY_LOCATION: 'tenure-apply-location',
  APPLY_CREDITS: 'tenure-apply-credits',
  APPLY_STEP_INDICATOR: 'tenure-apply-step-indicator',
  APPLY_SEARCH_BUTTON: 'tenure-apply-search-button',
  APPLY_PRICING_INFO: 'tenure-apply-pricing-info',
} as const;

// =============================================================================
// STEP DEFINITIONS
// =============================================================================

const steps: OnboardingStep[] = [
  // ---------------------------------------------------------------------------
  // DISCOVER - Walkthrough sequence
  // ---------------------------------------------------------------------------
  {
    id: TENURE_STEPS.DISCOVER_WALKTHROUGH,
    variant: 'spotlight',
    triggers: [{ type: 'route', path: '/tenure/discover' }],
    completion: { type: 'dismiss' },
    prerequisites: [],
    group: 'discover',
    isPremium: false,
    content: {
      title: 'Discover Yourself',
      description:
        'Three assessments that reveal your work style, personality, and cognitive preferences. Your results shape the entire app experience.',
      targetId: TENURE_TARGETS.DISCOVER_PROGRESS,
      sequence: [
        {
          targetId: TENURE_TARGETS.DISCOVER_PROGRESS,
          title: 'Your Progress',
          description:
            'Track completion across all three assessments. Each one unlocks deeper personalization throughout Tenure.',
          position: 'bottom',
        },
        {
          targetId: TENURE_TARGETS.DISCOVER_RIASEC_CARD,
          title: 'Interest Profiler',
          description:
            'The RIASEC assessment maps your work interests across six dimensions. Your top types set the color theme for the entire app.',
          position: 'bottom',
        },
        {
          targetId: TENURE_TARGETS.DISCOVER_OCEAN_CARD,
          title: 'Personality Profile',
          description:
            'The Big Five assessment measures openness, conscientiousness, extraversion, agreeableness, and emotional stability.',
          position: 'bottom',
        },
        {
          targetId: TENURE_TARGETS.DISCOVER_JUNGIAN_CARD,
          title: 'Cognitive Style',
          description:
            'Discover how you process information and make decisions. Based on Jungian cognitive function theory.',
          position: 'bottom',
        },
      ],
    },
  },

  // ---------------------------------------------------------------------------
  // PREPARE - Walkthrough sequence
  // ---------------------------------------------------------------------------
  {
    id: TENURE_STEPS.PREPARE_WALKTHROUGH,
    variant: 'spotlight',
    triggers: [{ type: 'route', path: '/tenure/prepare' }],
    completion: { type: 'dismiss' },
    prerequisites: [],
    group: 'prepare',
    isPremium: false,
    content: {
      title: 'Resume Builder',
      description:
        'Upload your resume, then tailor it for specific jobs with AI. Build a repository of targeted variants.',
      targetId: TENURE_TARGETS.PREPARE_UPLOAD,
      sequence: [
        {
          targetId: TENURE_TARGETS.PREPARE_UPLOAD,
          title: 'Upload Your Resume',
          description:
            'Start by uploading your master resume. Tenure parses it into structured sections you can review and edit.',
          position: 'bottom',
        },
        {
          targetId: TENURE_TARGETS.PREPARE_TABS,
          title: 'Builder, Wizard, Repository',
          description:
            'Builder edits your master resume. Wizard creates job-targeted variants with AI. Repository stores all your versions.',
          position: 'bottom',
        },
        {
          targetId: TENURE_TARGETS.PREPARE_WIZARD,
          title: 'AI Resume Wizard',
          description:
            'Paste a job description or enter a title, and AI tailors your resume — optimizing keywords, rewriting bullets, scoring the match.',
          position: 'bottom',
        },
        {
          targetId: TENURE_TARGETS.PREPARE_REPOSITORY,
          title: 'Resume Repository',
          description:
            'Every tailored variant is saved here. Compare versions, download PDFs, and track which resume you sent where.',
          position: 'bottom',
        },
      ],
    },
  },

  // ---------------------------------------------------------------------------
  // PROSPECT DASHBOARD - Walkthrough sequence
  // ---------------------------------------------------------------------------
  {
    id: TENURE_STEPS.PROSPECT_DASHBOARD_WALKTHROUGH,
    variant: 'spotlight',
    triggers: [{ type: 'route', path: '/tenure/prospect/dashboard' }],
    completion: { type: 'dismiss' },
    prerequisites: [],
    group: 'prospect-dashboard',
    isPremium: false,
    content: {
      title: 'Prospect Dashboard',
      description:
        'Your job search at a glance. Active applications, follow-ups due, and quick actions to keep momentum.',
      targetId: TENURE_TARGETS.PROSPECT_STATS_GRID,
      sequence: [
        {
          targetId: TENURE_TARGETS.PROSPECT_STATS_GRID,
          title: 'Pipeline Stats',
          description:
            'Real-time counts of active applications, interviews scheduled, offers received, and follow-ups due.',
          position: 'bottom',
        },
        {
          targetId: TENURE_TARGETS.PROSPECT_RECENT_ACTIVITY,
          title: 'Recent Activity',
          description:
            'A timeline of your latest actions — applications submitted, status changes, and interview updates.',
          position: 'top',
        },
        {
          targetId: TENURE_TARGETS.PROSPECT_QUICK_ACTIONS,
          title: 'Quick Actions',
          description:
            'Add a new job, import from CSV, export your data, or get tips to improve your search strategy.',
          position: 'top',
        },
        {
          targetId: TENURE_TARGETS.PROSPECT_LABOR_MARKET,
          title: 'Labor Market Insights',
          description:
            'Real-time salary data and job market trends powered by BLS. Know your worth before you negotiate.',
          position: 'top',
        },
      ],
    },
  },

  // ---------------------------------------------------------------------------
  // PROSPECT PIPELINE - Walkthrough sequence
  // ---------------------------------------------------------------------------
  {
    id: TENURE_STEPS.PROSPECT_PIPELINE_WALKTHROUGH,
    variant: 'spotlight',
    triggers: [{ type: 'route', path: '/tenure/prospect/pipeline' }],
    completion: { type: 'dismiss' },
    prerequisites: [],
    group: 'prospect-pipeline',
    isPremium: false,
    content: {
      title: 'Job Pipeline',
      description:
        'Track every application from saved to accepted. Kanban board or list view — your call.',
      targetId: TENURE_TARGETS.PIPELINE_ADD_JOB,
      sequence: [
        {
          targetId: TENURE_TARGETS.PIPELINE_ADD_JOB,
          title: 'Add a Job',
          description:
            'Enter company, role, salary, and URL. Each job moves through stages: Saved, Applied, Screening, Interviewing, Offered, Accepted.',
          position: 'bottom',
        },
        {
          targetId: TENURE_TARGETS.PIPELINE_VIEW_TOGGLE,
          title: 'Board or List',
          description:
            'Kanban board shows jobs in columns by status. List view shows a sortable table. Switch anytime.',
          position: 'bottom',
        },
        {
          targetId: TENURE_TARGETS.PIPELINE_SEARCH,
          title: 'Search and Sort',
          description:
            'Find jobs by company or role. Sort by date, salary, score, or status to focus on what matters.',
          position: 'bottom',
        },
        {
          targetId: TENURE_TARGETS.PIPELINE_BOARD,
          title: 'Pipeline Board',
          description:
            'Drag cards between columns to update status. Click any card to see full details, add notes, and track history.',
          position: 'top',
        },
      ],
    },
  },

  // ---------------------------------------------------------------------------
  // PROSPECT INSIGHTS - Walkthrough sequence
  // ---------------------------------------------------------------------------
  {
    id: TENURE_STEPS.PROSPECT_INSIGHTS_WALKTHROUGH,
    variant: 'spotlight',
    triggers: [{ type: 'route', path: '/tenure/prospect/insights' }],
    completion: { type: 'dismiss' },
    prerequisites: [],
    group: 'prospect-insights',
    isPremium: false,
    content: {
      title: 'Pipeline Insights',
      description:
        'Visualize your job search. Flow diagrams, conversion funnels, and activity trends.',
      targetId: TENURE_TARGETS.INSIGHTS_FLOW,
      sequence: [
        {
          targetId: TENURE_TARGETS.INSIGHTS_FLOW,
          title: 'Pipeline Flow',
          description:
            'A Sankey diagram showing how applications move through your pipeline. See where jobs drop off or advance.',
          position: 'bottom',
        },
        {
          targetId: TENURE_TARGETS.INSIGHTS_ANALYTICS,
          title: 'Conversion Analytics',
          description:
            'Funnel metrics: what percentage of applications reach each stage? Track your hit rate over time.',
          position: 'bottom',
        },
        {
          targetId: TENURE_TARGETS.INSIGHTS_TRENDS,
          title: 'Trends & Market Intelligence',
          description:
            'Application velocity, response times, and live Bureau of Labor Statistics market data including industry heatmaps and wage trends.',
          position: 'bottom',
        },
      ],
    },
  },

  // ---------------------------------------------------------------------------
  // PROSPER DASHBOARD - Walkthrough sequence
  // ---------------------------------------------------------------------------
  {
    id: TENURE_STEPS.PROSPER_DASHBOARD_WALKTHROUGH,
    variant: 'spotlight',
    triggers: [{ type: 'route', path: '/tenure/prosper' }],
    completion: { type: 'dismiss' },
    prerequisites: [],
    group: 'prosper',
    isPremium: false,
    content: {
      title: 'Prosper',
      description:
        'Your career growth hub. Track compensation, journal accomplishments, collect reviews, and export your career story.',
      targetId: TENURE_TARGETS.PROSPER_SIDEBAR,
      sequence: [
        {
          targetId: TENURE_TARGETS.PROSPER_SIDEBAR,
          title: 'Navigation',
          description:
            'Dashboard, Your Worth, Journal, Reviews, and Export. Each section tracks a different dimension of your career growth.',
          position: 'right',
        },
        {
          targetId: TENURE_TARGETS.PROSPER_CONTENT,
          title: 'Prosper Dashboard',
          description:
            'An overview of your compensation trajectory, recent journal entries, and upcoming review milestones.',
          position: 'left',
        },
      ],
    },
  },

  // ---------------------------------------------------------------------------
  // PROSPER YOUR WORTH - Walkthrough sequence
  // ---------------------------------------------------------------------------
  {
    id: TENURE_STEPS.PROSPER_WORTH_WALKTHROUGH,
    variant: 'spotlight',
    triggers: [{ type: 'route', path: '/tenure/prosper/your-worth' }],
    completion: { type: 'dismiss' },
    prerequisites: [],
    group: 'prosper-worth',
    isPremium: false,
    content: {
      title: 'Your Worth',
      description:
        'Track every raise, promotion, and job change. See your compensation growth over time.',
      targetId: TENURE_TARGETS.WORTH_ADD_SALARY,
      sequence: [
        {
          targetId: TENURE_TARGETS.WORTH_ADD_SALARY,
          title: 'Add Salary Entry',
          description:
            'Record your base salary, bonus, equity, and total compensation for each role. Include the date and any notes.',
          position: 'bottom',
        },
        {
          targetId: TENURE_TARGETS.WORTH_CHART_TABS,
          title: 'Chart or History',
          description:
            'Chart view plots your compensation growth over time. History view shows a detailed table of every entry.',
          position: 'bottom',
        },
        {
          targetId: TENURE_TARGETS.WORTH_CHART,
          title: 'Growth Chart',
          description:
            'Visualize your compensation trajectory. See how raises, promotions, and job changes shaped your earning power.',
          position: 'top',
        },
      ],
    },
  },

  // ---------------------------------------------------------------------------
  // PROSPER JOURNAL - Walkthrough sequence
  // ---------------------------------------------------------------------------
  {
    id: TENURE_STEPS.PROSPER_JOURNAL_WALKTHROUGH,
    variant: 'spotlight',
    triggers: [{ type: 'route', path: '/tenure/prosper/journal' }],
    completion: { type: 'dismiss' },
    prerequisites: [],
    group: 'prosper-journal',
    isPremium: false,
    content: {
      title: 'Career Journal',
      description:
        'Quarterly check-ins and accomplishment tracking. Document your wins, reflect on challenges, and build your career story.',
      targetId: TENURE_TARGETS.JOURNAL_ACTIONS,
      sequence: [
        {
          targetId: TENURE_TARGETS.JOURNAL_ACTIONS,
          title: 'Check-Ins and Quick Logs',
          description:
            'Start a quarterly check-in with structured prompts, or quick-log an accomplishment anytime. Build the habit of capturing wins.',
          position: 'bottom',
        },
        {
          targetId: TENURE_TARGETS.JOURNAL_TIMELINE,
          title: 'Your Journey',
          description:
            'A chronological timeline of check-ins and accomplishments. Review your growth over quarters and years.',
          position: 'top',
        },
      ],
    },
  },

  // ---------------------------------------------------------------------------
  // PROSPER REVIEWS / 360 - Walkthrough sequence
  // ---------------------------------------------------------------------------
  {
    id: TENURE_STEPS.PROSPER_REVIEWS_WALKTHROUGH,
    variant: 'spotlight',
    triggers: [{ type: 'route', path: '/tenure/prosper/reviews' }],
    completion: { type: 'dismiss' },
    prerequisites: [],
    group: 'prosper-reviews',
    isPremium: false,
    content: {
      title: '360 Reviews',
      description:
        'Create review cycles, rate yourself, collect feedback from peers and managers, and showcase accolades.',
      targetId: TENURE_TARGETS.REVIEWS_TABS,
      sequence: [
        {
          targetId: TENURE_TARGETS.REVIEWS_TABS,
          title: 'Cycles and Accolades',
          description:
            'Switch between Review Cycles (structured feedback rounds) and Accolades (awards, recognition, and kudos).',
          position: 'bottom',
        },
        {
          targetId: TENURE_TARGETS.REVIEWS_CYCLES,
          title: 'Review Cycles',
          description:
            'Create a review cycle for each period. Each cycle has a self-assessment, peer feedback requests, and a summary.',
          position: 'bottom',
        },
        {
          targetId: TENURE_TARGETS.REVIEWS_SELF_REVIEW,
          title: 'Self-Assessment',
          description:
            'Rate yourself on six dimensions, document accomplishments, challenges, and growth areas. This becomes your foundation.',
          position: 'top',
        },
        {
          targetId: TENURE_TARGETS.REVIEWS_FEEDBACK,
          title: '360 Feedback Collection',
          description:
            'Request feedback from peers, managers, and reports via secure shareable links. Track who has viewed and responded.',
          position: 'top',
        },
        {
          targetId: TENURE_TARGETS.REVIEWS_ACCOLADES,
          title: 'Accolades',
          description:
            'Showcase awards, certifications, recognition, and kudos. Build your brag document over time.',
          position: 'top',
        },
      ],
    },
  },

  // ---------------------------------------------------------------------------
  // APPLY - Walkthrough sequence
  // ---------------------------------------------------------------------------
  {
    id: TENURE_STEPS.APPLY_WALKTHROUGH,
    variant: 'spotlight',
    triggers: [{ type: 'route', path: '/tenure/apply' }],
    completion: { type: 'dismiss' },
    prerequisites: [],
    group: 'apply',
    isPremium: false,
    content: {
      title: 'Smart Job Applications',
      description:
        'Search for jobs, select multiple, and apply in bulk. Pay only for what you use with our token system.',
      targetId: TENURE_TARGETS.APPLY_SEARCH,
      sequence: [
        {
          targetId: TENURE_TARGETS.APPLY_SEARCH,
          title: 'Search Jobs',
          description:
            'Enter job titles, keywords, or company names. Search is always FREE - you only pay when you apply.',
          position: 'bottom',
        },
        {
          targetId: TENURE_TARGETS.APPLY_LOCATION,
          title: 'Location Filter',
          description:
            'Filter by city, state, or remote work. Start typing and select from suggestions.',
          position: 'bottom',
        },
        {
          targetId: TENURE_TARGETS.APPLY_CREDITS,
          title: 'Token Balance',
          description:
            'Your application tokens. Each application costs 1 token, cover letters add 0.5. Every 10th application is FREE.',
          position: 'bottom',
        },
        {
          targetId: TENURE_TARGETS.APPLY_STEP_INDICATOR,
          title: 'Application Workflow',
          description:
            'Follow the 5-step process: Search, Results, Review, Checkout, and Track your applications.',
          position: 'bottom',
        },
        {
          targetId: TENURE_TARGETS.APPLY_PRICING_INFO,
          title: 'Transparent Pricing',
          description:
            'No subscriptions required. Buy tokens as you need them. Failed applications get refunded automatically.',
          position: 'top',
        },
      ],
    },
  },

  // ---------------------------------------------------------------------------
  // MILESTONE CELEBRATIONS
  // ---------------------------------------------------------------------------
  {
    id: TENURE_STEPS.FIRST_ASSESSMENT,
    variant: 'milestone-toast',
    triggers: [{ type: 'milestone', milestone: 'assessments_completed', threshold: 1 }],
    completion: { type: 'dismiss' },
    prerequisites: [],
    group: 'milestones',
    isPremium: false,
    content: {
      title: 'First Assessment Complete',
      description:
        'Your results are shaping the app. Complete the other assessments to unlock the full picture.',
    },
  },

  {
    id: TENURE_STEPS.ALL_ASSESSMENTS,
    variant: 'milestone-toast',
    triggers: [{ type: 'milestone', milestone: 'assessments_completed', threshold: 3 }],
    completion: { type: 'dismiss' },
    prerequisites: [TENURE_STEPS.FIRST_ASSESSMENT],
    group: 'milestones',
    isPremium: false,
    content: {
      title: 'All Assessments Complete',
      description: 'Your full profile is live. Head to Prepare to start tailoring your resume.',
    },
  },

  {
    id: TENURE_STEPS.FIRST_RESUME,
    variant: 'milestone-toast',
    triggers: [{ type: 'milestone', milestone: 'resumes_uploaded', threshold: 1 }],
    completion: { type: 'dismiss' },
    prerequisites: [],
    group: 'milestones',
    isPremium: false,
    content: {
      title: 'Resume Uploaded',
      description: 'Your master resume is ready. Use the Wizard to create job-targeted variants.',
    },
  },

  {
    id: TENURE_STEPS.FIRST_JOB,
    variant: 'milestone-toast',
    triggers: [{ type: 'milestone', milestone: 'jobs_added', threshold: 1 }],
    completion: { type: 'dismiss' },
    prerequisites: [],
    group: 'milestones',
    isPremium: false,
    content: {
      title: 'First Job Tracked',
      description:
        'Your pipeline is started. Add more jobs and watch your search strategy take shape.',
    },
  },

  {
    id: TENURE_STEPS.FIVE_JOBS,
    variant: 'milestone-toast',
    triggers: [{ type: 'milestone', milestone: 'jobs_added', threshold: 5 }],
    completion: { type: 'dismiss' },
    prerequisites: [TENURE_STEPS.FIRST_JOB],
    group: 'milestones',
    isPremium: false,
    content: {
      title: 'Pipeline Growing',
      description: 'Five jobs tracked. Check Insights for flow analysis and conversion metrics.',
    },
  },

  {
    id: TENURE_STEPS.FIRST_SALARY_ENTRY,
    variant: 'milestone-toast',
    triggers: [{ type: 'milestone', milestone: 'salary_entries_added', threshold: 1 }],
    completion: { type: 'dismiss' },
    prerequisites: [],
    group: 'milestones',
    isPremium: false,
    content: {
      title: 'Worth Tracking Started',
      description:
        'Add more entries as your compensation changes. The chart tells your growth story.',
    },
  },

  {
    id: TENURE_STEPS.FIRST_BULK_APPLY,
    variant: 'milestone-toast',
    triggers: [{ type: 'milestone', milestone: 'bulk_applications_completed', threshold: 1 }],
    completion: { type: 'dismiss' },
    prerequisites: [],
    group: 'milestones',
    isPremium: false,
    content: {
      title: 'First Bulk Application',
      description:
        'Applications are being processed. Check the Track view for progress and head to Prospect to manage responses.',
    },
  },

  // ---------------------------------------------------------------------------
  // PREMIUM SPOTLIGHTS
  // ---------------------------------------------------------------------------
  {
    id: TENURE_STEPS.PREMIUM_AI_RESUME,
    variant: 'premium-teaser',
    triggers: [{ type: 'route', path: '/tenure/prepare' }],
    completion: { type: 'dismiss' },
    prerequisites: [TENURE_STEPS.PREPARE_WALKTHROUGH],
    group: 'premium',
    isPremium: true,
    content: {
      title: 'AI Resume Tailoring',
      description:
        'Paste a job description, and AI rewrites your resume — optimized keywords, quantified bullets, ATS-friendly formatting.',
      featureName: 'tenure_extras',
      valueProposition: 'Stop manually tailoring resumes. Let AI handle the heavy lifting.',
      ctaLabel: 'Unlock AI Features',
      secondaryLabel: 'Maybe Later',
    },
  },

  {
    id: TENURE_STEPS.PREMIUM_SYNC,
    variant: 'premium-teaser',
    triggers: [{ type: 'manual' }],
    completion: { type: 'dismiss' },
    prerequisites: [],
    group: 'premium',
    isPremium: true,
    content: {
      title: 'Cloud Sync',
      description:
        'Your pipeline, resumes, and assessments — synced across all your devices. Encrypted end-to-end.',
      featureName: 'sync',
      valueProposition: 'Apply on your phone, review on your laptop. Your data follows you.',
      ctaLabel: 'Unlock Sync',
      secondaryLabel: 'Maybe Later',
    },
  },
];

// =============================================================================
// MILESTONE DEFINITIONS
// =============================================================================

const milestones: MilestoneDefinition[] = [
  {
    name: 'assessments_completed',
    thresholds: [
      { value: 1, stepId: TENURE_STEPS.FIRST_ASSESSMENT },
      { value: 3, stepId: TENURE_STEPS.ALL_ASSESSMENTS },
    ],
  },
  {
    name: 'resumes_uploaded',
    thresholds: [{ value: 1, stepId: TENURE_STEPS.FIRST_RESUME }],
  },
  {
    name: 'jobs_added',
    thresholds: [
      { value: 1, stepId: TENURE_STEPS.FIRST_JOB },
      { value: 5, stepId: TENURE_STEPS.FIVE_JOBS },
    ],
  },
  {
    name: 'salary_entries_added',
    thresholds: [{ value: 1, stepId: TENURE_STEPS.FIRST_SALARY_ENTRY }],
  },
  {
    name: 'bulk_applications_completed',
    thresholds: [{ value: 1, stepId: TENURE_STEPS.FIRST_BULK_APPLY }],
  },
];

// =============================================================================
// EXISTING USER DETECTION
// =============================================================================

function detectExistingTenureUser(): boolean {
  try {
    // Check unified engine first (primary source of truth)
    const engine = getTacoSyncEngine();
    if (engine) {
      const assessments = engine.read('tenure.assessments');
      if (assessments && (assessments as Record<string, unknown>).riasec) return true;

      const pipeline = engine.read('tenure.pipeline.applications');
      if (Array.isArray(pipeline) && pipeline.length > 0) return true;

      const resume = engine.read('tenure.prepare.masterResume');
      if (resume) return true;

      const prosper = engine.read('tenure.prosper.salaryHistory');
      if (Array.isArray(prosper) && prosper.length > 0) return true;
    }

    // Deprecated localStorage fallback checks (for users not yet migrated)
    const riasecLs = localStorage.getItem('tenure_riasec_answers');
    if (riasecLs) {
      const parsed = JSON.parse(riasecLs);
      if (parsed && Object.keys(parsed).length > 0) return true;
    }

    const pipelineLs = localStorage.getItem('tenure_prospect_pipeline');
    if (pipelineLs) {
      const parsed = JSON.parse(pipelineLs);
      if (parsed && Array.isArray(parsed) && parsed.length > 0) return true;
    }

    const resumeLs = localStorage.getItem('tenure_prepare_master');
    if (resumeLs) return true;

    const prosperLs = localStorage.getItem('tenure_prosper_salary');
    if (prosperLs) {
      const parsed = JSON.parse(prosperLs);
      if (parsed && Array.isArray(parsed) && parsed.length > 0) return true;
    }

    return false;
  } catch {
    return true;
  }
}

// =============================================================================
// CONFIG EXPORT
// =============================================================================

export const TENURE_ONBOARDING_STORAGE_KEY = 'tenure_onboarding';

export const tenureOnboardingConfig: OnboardingConfig = {
  storageKey: TENURE_ONBOARDING_STORAGE_KEY,
  steps,
  milestones,
  version: 1,
  detectExistingUser: detectExistingTenureUser,
};

// =============================================================================
// VIEW GROUP MAPPINGS
// =============================================================================

export const ROUTE_TO_GROUP: Record<string, string> = {
  '/tenure/discover': 'discover',
  '/tenure/discover/overview': 'discover',
  '/tenure/prepare': 'prepare',
  '/tenure/prospect/dashboard': 'prospect-dashboard',
  '/tenure/prospect/pipeline': 'prospect-pipeline',
  '/tenure/prospect/insights': 'prospect-insights',
  '/tenure/prospect/insights/flow': 'prospect-insights',
  '/tenure/prospect/insights/analytics': 'prospect-insights',
  '/tenure/prospect/insights/trends': 'prospect-insights',
  '/tenure/prosper': 'prosper',
  '/tenure/prosper/dashboard': 'prosper',
  '/tenure/prosper/your-worth': 'prosper-worth',
  '/tenure/prosper/journal': 'prosper-journal',
  '/tenure/prosper/reviews': 'prosper-reviews',
  '/tenure/apply': 'apply',
};

export function resolveRouteGroup(route: string): string | undefined {
  // Exact match first
  if (ROUTE_TO_GROUP[route]) return ROUTE_TO_GROUP[route];

  // Prefix matches for nested routes
  if (route.startsWith('/tenure/discover')) return 'discover';
  if (route.startsWith('/tenure/prospect/insights')) return 'prospect-insights';
  if (route.startsWith('/tenure/prosper/your-worth')) return 'prosper-worth';
  if (route.startsWith('/tenure/prosper/journal')) return 'prosper-journal';
  if (route.startsWith('/tenure/prosper/reviews')) return 'prosper-reviews';
  if (route.startsWith('/tenure/prosper')) return 'prosper';
  if (route.startsWith('/tenure/apply')) return 'apply';

  return undefined;
}

export const GROUP_DISPLAY_NAMES: Record<string, string> = {
  discover: 'Discover',
  prepare: 'Prepare',
  'prospect-dashboard': 'the Prospect Dashboard',
  'prospect-pipeline': 'the Job Pipeline',
  'prospect-insights': 'Pipeline Insights',
  prosper: 'Prosper',
  'prosper-worth': 'Your Worth',
  'prosper-journal': 'the Career Journal',
  'prosper-reviews': '360 Reviews',
  apply: 'Apply',
};
