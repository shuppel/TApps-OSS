/**
 * Tempo Onboarding Configuration
 *
 * Defines all onboarding steps, walkthrough sequences, milestones,
 * and premium spotlights specific to the Tempo app.
 *
 * The onboarding philosophy: user dives straight in, gets asked if they
 * want a tour of the current screen. Tour demonstrates real UI elements.
 * Organic premium discovery — never aggressive, always shows the free path.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import type {
  OnboardingConfig,
  OnboardingStep,
  MilestoneDefinition,
} from '../../../lib/onboarding';
import { getTacoSyncEngine } from '@shared/sync';

// =============================================================================
// STEP IDS (constants for referencing across files)
// =============================================================================

export const TEMPO_STEPS = {
  // Queue walkthrough
  QUEUE_WALKTHROUGH: 'tempo-queue-walkthrough',
  QUEUE_EMPTY_HINT: 'tempo-queue-empty-hint',

  // Session list walkthrough
  SESSIONS_WALKTHROUGH: 'tempo-sessions-walkthrough',
  SESSIONS_EMPTY_HINT: 'tempo-sessions-empty-hint',

  // Active session walkthrough
  ACTIVE_SESSION_WALKTHROUGH: 'tempo-active-session-walkthrough',

  // Ledger walkthrough
  LEDGER_WALKTHROUGH: 'tempo-ledger-walkthrough',
  LEDGER_EMPTY_HINT: 'tempo-ledger-empty-hint',

  // Brain dump
  BRAIN_DUMP_WALKTHROUGH: 'tempo-brain-dump-walkthrough',
  BRAIN_DUMP_INTRO: 'tempo-brain-dump-intro',
  BRAIN_DUMP_PREMIUM: 'tempo-brain-dump-premium',

  // Your Tempo
  YOUR_TEMPO_WALKTHROUGH: 'tempo-your-tempo-walkthrough',
  YOUR_TEMPO_INTRO: 'tempo-your-tempo-intro',

  // Entry detail walkthrough
  ENTRY_DETAIL_WALKTHROUGH: 'tempo-entry-detail-walkthrough',

  // Composition walkthrough
  COMPOSITION_WALKTHROUGH: 'tempo-composition-walkthrough',

  // Collection walkthrough
  COLLECTION_WALKTHROUGH: 'tempo-collection-walkthrough',

  // Tag view walkthrough
  TAG_VIEW_WALKTHROUGH: 'tempo-tag-view-walkthrough',

  // Milestones
  FIRST_TASK: 'tempo-milestone-first-task',
  FIVE_TASKS: 'tempo-milestone-five-tasks',
  FIRST_SESSION: 'tempo-milestone-first-session',
  THREE_SESSIONS: 'tempo-milestone-three-sessions',
  FIRST_DEBRIEF: 'tempo-milestone-first-debrief',
  TEN_TASKS_COMPLETE: 'tempo-milestone-ten-complete',

  // Premium spotlights
  PREMIUM_SESSION_AI: 'tempo-premium-session-ai',
  PREMIUM_WEEKLY_REPORTS: 'tempo-premium-weekly-reports',
  PREMIUM_SYNC: 'tempo-premium-sync',
} as const;

// =============================================================================
// ONBOARDING TARGET IDS (data-onboarding-id values on UI elements)
// =============================================================================

export const TEMPO_TARGETS = {
  // Queue targets
  QUICK_ADD_TASK: 'tempo-quick-add-task',
  QUICK_ADD_PRIORITY: 'tempo-quick-add-priority',
  QUICK_ADD_TAGS: 'tempo-quick-add-tags',
  QUICK_ADD_FROG: 'tempo-quick-add-frog',
  QUEUE_SORT: 'tempo-queue-sort',
  QUEUE_GROUP_BY: 'tempo-queue-group-by',
  QUEUE_VIEW_TOGGLE: 'tempo-queue-view-toggle',
  QUEUE_FILTER: 'tempo-queue-filter',
  QUEUE_IMPORT: 'tempo-queue-import',

  // Session list targets
  NEW_SESSION_BTN: 'tempo-new-session-btn',
  SESSION_FILTER_BAR: 'tempo-session-filter-bar',
  SESSION_LIST: 'tempo-session-list',
  SESSIONS_TAB: 'tempo-tab-sessions',

  // Active session targets
  SESSION_HEADER: 'tempo-session-header',
  SESSION_ACTIVE_TIMER: 'tempo-session-active-timer',
  SESSION_TIMELINE: 'tempo-session-timeline',
  SESSION_CALENDAR: 'tempo-session-calendar',

  // Ledger targets
  CREATE_ENTRY_BTN: 'tempo-create-entry-btn',
  LEDGER_IMPORT: 'tempo-ledger-import',
  LEDGER_SEARCH: 'tempo-ledger-search',
  ENTRY_TYPE_FILTERS: 'tempo-entry-type-filters',
  LEDGER_VIEW_TOGGLE: 'tempo-ledger-view-toggle',
  LEDGER_SORT: 'tempo-ledger-sort',
  LEDGER_COMPOSITIONS: 'tempo-ledger-compositions',
  LEDGER_COLLECTIONS: 'tempo-ledger-collections',
  LEDGER_PINNED_TAGS: 'tempo-ledger-pinned-tags',

  // Brain Dump targets
  BRAIN_DUMP_INPUT: 'tempo-brain-dump-input',
  BRAIN_DUMP_VOICE: 'tempo-brain-dump-voice',
  BRAIN_DUMP_ANALYZE: 'tempo-brain-dump-analyze',
  BRAIN_DUMP_PULL_QUEUE: 'tempo-brain-dump-pull-queue',
  BRAIN_DUMP_RESULTS: 'tempo-brain-dump-results',

  // Entry detail targets
  ENTRY_DETAIL_HEADER: 'tempo-entry-detail-header',
  ENTRY_DETAIL_ABOUT: 'tempo-entry-detail-about',
  ENTRY_DETAIL_CONNECTIONS: 'tempo-entry-detail-connections',
  ENTRY_DETAIL_TASKS: 'tempo-entry-detail-tasks',
  ENTRY_DETAIL_TIMELINE: 'tempo-entry-detail-timeline',
  ENTRY_DETAIL_COMMENTS: 'tempo-entry-detail-comments',

  // Composition targets
  COMPOSITION_TABS: 'tempo-composition-tabs',
  COMPOSITION_STATS: 'tempo-composition-stats',
  COMPOSITION_STAGES: 'tempo-composition-stages',
  COMPOSITION_PLAN: 'tempo-composition-plan',
  COMPOSITION_ACTIVITY: 'tempo-composition-activity',

  // Collection targets
  COLLECTION_GRAPH: 'tempo-collection-graph',
  COLLECTION_LEGEND: 'tempo-collection-legend',
  COLLECTION_VIEW_TOGGLE: 'tempo-collection-view-toggle',

  // Tag view targets
  TAG_VIEW_HEADER: 'tempo-tag-view-header',
  TAG_VIEW_TASKS: 'tempo-tag-view-tasks',
  TAG_VIEW_MENTIONS: 'tempo-tag-view-mentions',
  TAG_VIEW_ENTRIES: 'tempo-tag-view-entries',

  // Your Tempo targets
  YOUR_TEMPO_SUMMARY: 'tempo-your-tempo-summary',
  YOUR_TEMPO_TRENDS: 'tempo-your-tempo-trends',
  YOUR_TEMPO_DEBRIEFS: 'tempo-your-tempo-debriefs',
  YOUR_TEMPO_ACCOMPLISHMENTS: 'tempo-your-tempo-accomplishments',
  YOUR_TEMPO_WEEKLY_REPORT: 'tempo-your-tempo-weekly-report',
} as const;

// =============================================================================
// STEP DEFINITIONS
// =============================================================================

const steps: OnboardingStep[] = [
  // ---------------------------------------------------------------------------
  // QUEUE - Walkthrough sequence (guided tour of the Queue screen)
  // ---------------------------------------------------------------------------
  {
    id: TEMPO_STEPS.QUEUE_WALKTHROUGH,
    variant: 'spotlight',
    triggers: [{ type: 'route', path: '/tempo/queue' }],
    completion: { type: 'dismiss' },
    prerequisites: [],
    group: 'queue',
    isPremium: false,
    content: {
      title: 'The Queue',
      description: 'Your task backlog. Capture everything here, then focus on what matters.',
      targetId: TEMPO_TARGETS.QUICK_ADD_TASK,
      sequence: [
        {
          targetId: TEMPO_TARGETS.QUICK_ADD_TASK,
          title: 'Capture Tasks',
          description:
            'Type a task, set the duration, and hit Enter. Less time planning, more time doing.',
          position: 'bottom',
        },
        {
          targetId: TEMPO_TARGETS.QUICK_ADD_PRIORITY,
          title: 'Set Priority',
          description:
            'Urgent, High, Medium, or Low. Tasks auto-sort so the important stuff floats to the top.',
          position: 'bottom',
        },
        {
          targetId: TEMPO_TARGETS.QUICK_ADD_TAGS,
          title: 'Organize with Tags & Mentions',
          description:
            'Type #project to tag, @person to link people from your Ledger. Context without the overhead.',
          position: 'bottom',
        },
        {
          targetId: TEMPO_TARGETS.QUICK_ADD_FROG,
          title: 'Eat the Frog',
          description:
            'Mark your hardest task as the Frog. Tackle it first — everything after feels easier.',
          position: 'bottom',
        },
        {
          targetId: TEMPO_TARGETS.QUEUE_SORT,
          title: 'Sort Your Queue',
          description:
            'Sort by priority, due date, duration, or recency. The default smart sort puts urgent tasks and frogs at the top.',
          position: 'bottom',
        },
        {
          targetId: TEMPO_TARGETS.QUEUE_FILTER,
          title: 'Filter by Tag',
          description:
            'Focus on one project or context at a time. Filter by any tag to see only what matters now.',
          position: 'bottom',
        },
        {
          targetId: TEMPO_TARGETS.QUEUE_GROUP_BY,
          title: 'Group Tasks',
          description:
            'Group by priority, tag, or status to see your queue organized the way you think about work.',
          position: 'bottom',
        },
        {
          targetId: TEMPO_TARGETS.QUEUE_VIEW_TOGGLE,
          title: 'Switch Views',
          description:
            'Toggle between list view and card view. Cards show more detail at a glance.',
          position: 'bottom',
        },
        {
          targetId: TEMPO_TARGETS.QUEUE_IMPORT,
          title: 'Bulk Import',
          description:
            'Paste a list of tasks to import them all at once. Great for migrating from other tools.',
          position: 'top',
        },
      ],
    },
  },

  // Queue empty state hint (shows when queue is empty regardless of walkthrough)
  {
    id: TEMPO_STEPS.QUEUE_EMPTY_HINT,
    variant: 'hint',
    triggers: [{ type: 'empty-state', viewId: 'queue' }],
    completion: { type: 'action', milestone: 'tasks_created', threshold: 1 },
    prerequisites: [],
    group: 'queue',
    isPremium: false,
    content: {
      title: 'Your Queue is Empty',
      description:
        'Capture tasks above — title, duration, priority, done. Use #tags to organize and @mentions to link people. The goal: less admin, more doing.',
      icon: 'Tray',
    },
  },

  // ---------------------------------------------------------------------------
  // SESSIONS - Walkthrough sequence
  // ---------------------------------------------------------------------------
  {
    id: TEMPO_STEPS.SESSIONS_WALKTHROUGH,
    variant: 'spotlight',
    triggers: [{ type: 'route', path: '/tempo/sessions' }],
    completion: { type: 'dismiss' },
    prerequisites: [],
    group: 'sessions',
    isPremium: false,
    content: {
      title: 'Focus Sessions',
      description:
        'Turn your queue into timed work blocks. Less context-switching, more deep work.',
      targetId: TEMPO_TARGETS.NEW_SESSION_BTN,
      sequence: [
        {
          targetId: TEMPO_TARGETS.NEW_SESSION_BTN,
          title: 'Create a Session',
          description:
            'Pull tasks from your Queue into a focused work session. Set time blocks, take breaks, stay on track.',
          position: 'bottom',
        },
        {
          targetId: TEMPO_TARGETS.SESSION_FILTER_BAR,
          title: 'Filter Sessions',
          description:
            'Search by date or title and filter by status — planned, in-progress, completed, or deferred.',
          position: 'bottom',
        },
        {
          targetId: TEMPO_TARGETS.SESSION_LIST,
          title: 'Your Sessions',
          description:
            'Track planned, active, and completed sessions. Click any session to open it and start working.',
          position: 'top',
        },
      ],
    },
  },

  // Sessions empty state hint
  {
    id: TEMPO_STEPS.SESSIONS_EMPTY_HINT,
    variant: 'hint',
    triggers: [{ type: 'empty-state', viewId: 'sessions' }],
    completion: { type: 'action', milestone: 'sessions_created', threshold: 1 },
    prerequisites: [],
    group: 'sessions',
    isPremium: false,
    content: {
      title: 'No Sessions Yet',
      description:
        'Focus sessions turn your tasks into timed work blocks. Create one to start — you pick the tasks, set the durations, and Tempo keeps you on track.',
      icon: 'Calendar',
    },
  },

  // ---------------------------------------------------------------------------
  // ACTIVE SESSION - Walkthrough sequence (when user opens a session)
  // ---------------------------------------------------------------------------
  {
    id: TEMPO_STEPS.ACTIVE_SESSION_WALKTHROUGH,
    variant: 'spotlight',
    triggers: [{ type: 'route', path: '/tempo/sessions/' }],
    completion: { type: 'dismiss' },
    prerequisites: [],
    group: 'active-session',
    isPremium: false,
    content: {
      title: 'Your Focus Session',
      description:
        'This is where deep work happens. Timed blocks, structured breaks, and progress tracking.',
      targetId: TEMPO_TARGETS.SESSION_HEADER,
      sequence: [
        {
          targetId: TEMPO_TARGETS.SESSION_HEADER,
          title: 'Session Overview',
          description:
            'Your session date, total duration, work vs break split, and completion metrics. When the session is done, write a debrief here.',
          position: 'bottom',
        },
        {
          targetId: TEMPO_TARGETS.SESSION_ACTIVE_TIMER,
          title: 'Active Timer',
          description:
            'The heartbeat of your session. Start a timebox and the timer counts down. Pause, resume, add time, or complete early.',
          position: 'bottom',
        },
        {
          targetId: TEMPO_TARGETS.SESSION_CALENDAR,
          title: "Today's Calendar",
          description:
            "See today's events alongside your session. Click a meeting to join or open its virtual link directly.",
          position: 'left',
        },
        {
          targetId: TEMPO_TARGETS.SESSION_TIMELINE,
          title: 'Session Timeline',
          description:
            'Your story blocks and timeboxes laid out vertically. Start work blocks, take zen breaks, and track tasks as you go.',
          position: 'top',
        },
      ],
    },
  },

  // ---------------------------------------------------------------------------
  // LEDGER - Walkthrough sequence
  // ---------------------------------------------------------------------------
  {
    id: TEMPO_STEPS.LEDGER_WALKTHROUGH,
    variant: 'spotlight',
    triggers: [{ type: 'route', path: '/tempo/ledger' }],
    completion: { type: 'dismiss' },
    prerequisites: [],
    group: 'ledger',
    isPremium: false,
    content: {
      title: 'The Ledger',
      description: 'Track the people, projects, and things that matter to your work.',
      targetId: TEMPO_TARGETS.CREATE_ENTRY_BTN,
      sequence: [
        {
          targetId: TEMPO_TARGETS.CREATE_ENTRY_BTN,
          title: 'Create an Entry',
          description:
            'Add people, organizations, events, places, or things. These are the nouns of your work life.',
          position: 'bottom',
        },
        {
          targetId: TEMPO_TARGETS.LEDGER_SEARCH,
          title: 'Search the Ledger',
          description:
            'Quickly find any entry by name, type, or content. The search bar filters your entries as you type.',
          position: 'bottom',
        },
        {
          targetId: TEMPO_TARGETS.ENTRY_TYPE_FILTERS,
          title: 'Filter by Type',
          description:
            'Focus on people, organizations, events, places, or things. Tabs show counts so you know where your data lives.',
          position: 'bottom',
        },
        {
          targetId: TEMPO_TARGETS.LEDGER_VIEW_TOGGLE,
          title: 'Switch View Modes',
          description:
            'List view for scanning, grid view for visual browsing, and temporal view to see entries on a timeline.',
          position: 'bottom',
        },
        {
          targetId: TEMPO_TARGETS.LEDGER_SORT,
          title: 'Sort Entries',
          description:
            'Sort by name, type, date created, last modified, or next check-in. Find what needs attention.',
          position: 'bottom',
        },
        {
          targetId: TEMPO_TARGETS.LEDGER_COMPOSITIONS,
          title: 'Compositions',
          description:
            'Multi-stage projects. Hit the + button to create one directly, or click any existing composition for its kanban board, plan view, and activity timeline.',
          position: 'top',
        },
        {
          targetId: TEMPO_TARGETS.LEDGER_COLLECTIONS,
          title: 'Collections',
          description:
            'Group related entries together. Use the + button to create a new collection. Each one shows a force-directed graph of how entries connect.',
          position: 'top',
        },
        {
          targetId: TEMPO_TARGETS.LEDGER_PINNED_TAGS,
          title: 'Pinned Tags',
          description:
            'Your most-used tags pinned for quick access. Click any tag to see all entries and tasks associated with it.',
          position: 'top',
        },
        {
          targetId: TEMPO_TARGETS.LEDGER_IMPORT,
          title: 'Import Entries',
          description:
            'Bulk import contacts, projects, or other entries from a file. Great for getting started quickly.',
          position: 'bottom',
        },
      ],
    },
  },

  // Ledger empty state hint
  {
    id: TEMPO_STEPS.LEDGER_EMPTY_HINT,
    variant: 'hint',
    triggers: [{ type: 'empty-state', viewId: 'ledger' }],
    completion: { type: 'action', milestone: 'entries_created', threshold: 1 },
    prerequisites: [],
    group: 'ledger',
    isPremium: false,
    content: {
      title: 'No Entries Yet',
      description:
        'The Ledger tracks people, projects, and things in your world. Create entries here, then use @mentions in tasks to build connections automatically.',
      icon: 'Book',
    },
  },

  // ---------------------------------------------------------------------------
  // BRAIN DUMP - Walkthrough sequence (spotlight tour)
  // ---------------------------------------------------------------------------
  {
    id: TEMPO_STEPS.BRAIN_DUMP_WALKTHROUGH,
    variant: 'spotlight',
    triggers: [{ type: 'route', path: '/tempo/braindump' }],
    completion: { type: 'dismiss' },
    prerequisites: [],
    group: 'braindump',
    isPremium: false,
    content: {
      title: 'Braindump',
      description:
        'Dump everything on your mind. AI turns your stream of consciousness into organized tasks and sessions.',
      targetId: TEMPO_TARGETS.BRAIN_DUMP_INPUT,
      sequence: [
        {
          targetId: TEMPO_TARGETS.BRAIN_DUMP_INPUT,
          title: 'Type Your Thoughts',
          description:
            'Write naturally — tasks, meetings, ideas. Use #tags for projects and @mentions for people. AI figures out the rest.',
          position: 'bottom',
        },
        {
          targetId: TEMPO_TARGETS.BRAIN_DUMP_VOICE,
          title: 'Voice Input',
          description:
            'Prefer talking over typing? Hit the voice button and speak your mind. Transcription happens in real-time.',
          position: 'top',
        },
        {
          targetId: TEMPO_TARGETS.BRAIN_DUMP_ANALYZE,
          title: 'AI Analyze',
          description:
            'When you are done dumping, hit Analyze. AI breaks your text into organized work blocks with priorities, durations, and tags.',
          position: 'top',
        },
        {
          targetId: TEMPO_TARGETS.BRAIN_DUMP_PULL_QUEUE,
          title: 'Pull from Queue',
          description:
            'Already have tasks in your Queue? Pull them in here to include them in your next session plan.',
          position: 'bottom',
        },
      ],
    },
  },

  // Brain dump contextual intro hint (for premium users first visit)
  {
    id: TEMPO_STEPS.BRAIN_DUMP_INTRO,
    variant: 'hint',
    triggers: [{ type: 'route', path: '/tempo/braindump' }],
    completion: { type: 'action', milestone: 'brain_dumps_processed', threshold: 1 },
    prerequisites: [],
    group: 'braindump',
    isPremium: false,
    content: {
      title: 'Brain Dump',
      description:
        'Type or speak everything on your mind. AI organizes your thoughts into tasks, events, and stories. Just dump — let the machine do the sorting.',
      icon: 'Brain',
    },
  },

  // Brain dump premium teaser (for free users)
  {
    id: TEMPO_STEPS.BRAIN_DUMP_PREMIUM,
    variant: 'premium-teaser',
    triggers: [{ type: 'route', path: '/tempo/braindump' }],
    completion: { type: 'dismiss' },
    prerequisites: [],
    group: 'braindump',
    isPremium: true,
    content: {
      title: 'AI Brain Dump',
      description:
        'Voice or text — dump everything on your mind and AI turns it into organized tasks with priorities, durations, and tags.',
      featureName: 'tempo_extras',
      valueProposition:
        'Stop spending time organizing. Speak naturally, and Tempo sorts it for you.',
      ctaLabel: 'Unlock AI Features',
      secondaryLabel: 'Maybe Later',
    },
  },

  // ---------------------------------------------------------------------------
  // YOUR TEMPO - Walkthrough sequence (spotlight tour)
  // ---------------------------------------------------------------------------
  {
    id: TEMPO_STEPS.YOUR_TEMPO_WALKTHROUGH,
    variant: 'spotlight',
    triggers: [{ type: 'route', path: '/tempo/insights' }],
    completion: { type: 'dismiss' },
    prerequisites: [],
    group: 'insights',
    isPremium: false,
    content: {
      title: 'Your Tempo',
      description:
        'Your productivity dashboard. Patterns emerge as you complete sessions and write debriefs.',
      targetId: TEMPO_TARGETS.YOUR_TEMPO_SUMMARY,
      sequence: [
        {
          targetId: TEMPO_TARGETS.YOUR_TEMPO_SUMMARY,
          title: 'Summary Cards',
          description:
            'At a glance: total debriefs, average productivity and satisfaction ratings, and your most-used tags.',
          position: 'bottom',
        },
        {
          targetId: TEMPO_TARGETS.YOUR_TEMPO_TRENDS,
          title: 'Productivity Trends',
          description:
            'Track your productivity and satisfaction ratings over time. Patterns appear after a few sessions.',
          position: 'bottom',
        },
        {
          targetId: TEMPO_TARGETS.YOUR_TEMPO_DEBRIEFS,
          title: 'Recent Debriefs',
          description:
            'Your session reflections. Click any debrief to revisit your notes, ratings, and journal entries.',
          position: 'top',
        },
        {
          targetId: TEMPO_TARGETS.YOUR_TEMPO_ACCOMPLISHMENTS,
          title: 'Accomplishments',
          description:
            'Generate summaries of what you have done — for reviews, 1-1 meetings, or your brag document.',
          position: 'top',
        },
        {
          targetId: TEMPO_TARGETS.YOUR_TEMPO_WEEKLY_REPORT,
          title: 'Weekly Report',
          description:
            'AI-generated weekly summaries of your productivity, patterns, and areas for improvement. Premium feature.',
          position: 'top',
        },
      ],
    },
  },

  // Your Tempo dashboard intro hint
  {
    id: TEMPO_STEPS.YOUR_TEMPO_INTRO,
    variant: 'hint',
    triggers: [{ type: 'route', path: '/tempo/insights' }],
    completion: { type: 'dismiss' },
    prerequisites: [],
    group: 'insights',
    isPremium: false,
    content: {
      title: 'Your Tempo',
      description:
        'After completing sessions, your productivity patterns emerge here. Debriefs, trends, accomplishments — the more you use Tempo, the richer the picture.',
      icon: 'ChartLine',
    },
  },

  // ---------------------------------------------------------------------------
  // ENTRY DETAIL - Walkthrough sequence (triggered when viewing a ledger entry)
  // ---------------------------------------------------------------------------
  {
    id: TEMPO_STEPS.ENTRY_DETAIL_WALKTHROUGH,
    variant: 'spotlight',
    triggers: [{ type: 'route', path: '/tempo/ledger/' }], // Prefix match via resolveRouteGroup
    completion: { type: 'dismiss' },
    prerequisites: [],
    group: 'entry-detail',
    isPremium: false,
    content: {
      title: 'Entry Detail',
      description:
        'Everything about this entry in one place — info, connections, tasks, timeline, and notes.',
      targetId: TEMPO_TARGETS.ENTRY_DETAIL_HEADER,
      sequence: [
        {
          targetId: TEMPO_TARGETS.ENTRY_DETAIL_HEADER,
          title: 'Entry Overview',
          description:
            'The header shows the entry type, name, status, and tags. Edit or archive from here.',
          position: 'bottom',
        },
        {
          targetId: TEMPO_TARGETS.ENTRY_DETAIL_ABOUT,
          title: 'About',
          description:
            'Key details like contact info, dates, location, and description. Everything you need at a glance.',
          position: 'bottom',
        },
        {
          targetId: TEMPO_TARGETS.ENTRY_DETAIL_CONNECTIONS,
          title: 'Connections',
          description:
            'Linked entries and relationships. People connected to organizations, events tied to places — your knowledge graph.',
          position: 'bottom',
        },
        {
          targetId: TEMPO_TARGETS.ENTRY_DETAIL_TASKS,
          title: 'Linked Tasks',
          description:
            'Tasks from your Queue that reference this entry via @mentions. Track work tied to any person, org, or event.',
          position: 'top',
        },
        {
          targetId: TEMPO_TARGETS.ENTRY_DETAIL_TIMELINE,
          title: 'Activity Timeline',
          description:
            'A chronological feed of check-ins, updates, and interactions. Your history with this entry.',
          position: 'top',
        },
        {
          targetId: TEMPO_TARGETS.ENTRY_DETAIL_COMMENTS,
          title: 'Notes',
          description:
            'Free-form notes attached to this entry. Use #tags and @mentions to cross-reference your ledger.',
          position: 'top',
        },
      ],
    },
  },

  // ---------------------------------------------------------------------------
  // COMPOSITION - Walkthrough sequence (triggered when viewing a composition tag)
  // ---------------------------------------------------------------------------
  {
    id: TEMPO_STEPS.COMPOSITION_WALKTHROUGH,
    variant: 'spotlight',
    triggers: [{ type: 'route', path: '/tempo/ledger/tag/' }], // Prefix match via resolveRouteGroup
    completion: { type: 'dismiss' },
    prerequisites: [],
    group: 'composition',
    isPremium: false,
    content: {
      title: 'Composition Dashboard',
      description:
        'Compositions are multi-stage projects. Track entries through stages, monitor progress, and plan your work.',
      targetId: TEMPO_TARGETS.COMPOSITION_TABS,
      sequence: [
        {
          targetId: TEMPO_TARGETS.COMPOSITION_TABS,
          title: 'Dashboard Tabs',
          description:
            'Switch between Overview (stats and distribution), Plan (kanban board), and Activity (timeline of changes).',
          position: 'bottom',
        },
        {
          targetId: TEMPO_TARGETS.COMPOSITION_STATS,
          title: 'Project Stats',
          description:
            'At a glance: total entries, linked tasks, time tracked, and overall completion percentage.',
          position: 'bottom',
        },
        {
          targetId: TEMPO_TARGETS.COMPOSITION_STAGES,
          title: 'Stage Distribution',
          description:
            'See how entries are distributed across your composition stages. Track progress visually.',
          position: 'bottom',
        },
        {
          targetId: TEMPO_TARGETS.COMPOSITION_PLAN,
          title: 'Plan View',
          description:
            'A kanban-style board for your composition. Drag entries between stages, manage tasks, and track progress.',
          position: 'top',
        },
        {
          targetId: TEMPO_TARGETS.COMPOSITION_ACTIVITY,
          title: 'Activity Feed',
          description:
            'A timeline of everything that happened in this composition — entries added, stages changed, tasks completed.',
          position: 'top',
        },
      ],
    },
  },

  // ---------------------------------------------------------------------------
  // COLLECTION - Walkthrough sequence (triggered when viewing a collection tag)
  // ---------------------------------------------------------------------------
  {
    id: TEMPO_STEPS.COLLECTION_WALKTHROUGH,
    variant: 'spotlight',
    triggers: [{ type: 'route', path: '/tempo/ledger/tag/' }], // Same route, different group detection
    completion: { type: 'dismiss' },
    prerequisites: [],
    group: 'collection',
    isPremium: false,
    content: {
      title: 'Collection View',
      description:
        'Collections group related entries with a relationship graph. See how people, orgs, and events connect.',
      targetId: TEMPO_TARGETS.TAG_VIEW_HEADER,
      sequence: [
        {
          targetId: TEMPO_TARGETS.TAG_VIEW_HEADER,
          title: 'Collection Header',
          description:
            'The collection name, entry count, and status. Edit the tag metadata or navigate back to the ledger.',
          position: 'bottom',
        },
        {
          targetId: TEMPO_TARGETS.COLLECTION_VIEW_TOGGLE,
          title: 'Grid or Graph',
          description:
            'Switch between a card grid and an interactive relationship graph. The graph shows how entries connect.',
          position: 'bottom',
        },
        {
          targetId: TEMPO_TARGETS.COLLECTION_GRAPH,
          title: 'Relationship Graph',
          description:
            'A force-directed graph showing entries as nodes and relationships as edges. Drag, zoom, and click to explore.',
          position: 'top',
        },
        {
          targetId: TEMPO_TARGETS.COLLECTION_LEGEND,
          title: 'Graph Legend',
          description:
            'Node colors represent entry types — people, organizations, events, places, and things.',
          position: 'top',
        },
      ],
    },
  },

  // ---------------------------------------------------------------------------
  // TAG VIEW - Walkthrough sequence (triggered when viewing a plain tag)
  // ---------------------------------------------------------------------------
  {
    id: TEMPO_STEPS.TAG_VIEW_WALKTHROUGH,
    variant: 'spotlight',
    triggers: [{ type: 'route', path: '/tempo/ledger/tag/' }],
    completion: { type: 'dismiss' },
    prerequisites: [],
    group: 'tag-view',
    isPremium: false,
    content: {
      title: 'Tag View',
      description:
        'All entries and tasks tagged with this label. A focused lens on one slice of your ledger.',
      targetId: TEMPO_TARGETS.TAG_VIEW_HEADER,
      sequence: [
        {
          targetId: TEMPO_TARGETS.TAG_VIEW_HEADER,
          title: 'Tag Overview',
          description:
            'The tag name, type badge, entry count, and status. Edit the tag or navigate back.',
          position: 'bottom',
        },
        {
          targetId: TEMPO_TARGETS.TAG_VIEW_TASKS,
          title: 'Tagged Tasks',
          description:
            'Queue tasks that use this tag. See what work is planned, in progress, or completed for this topic.',
          position: 'bottom',
        },
        {
          targetId: TEMPO_TARGETS.TAG_VIEW_MENTIONS,
          title: 'Mentions',
          description:
            'Comments and notes across your ledger that reference this tag. Surface context from everywhere.',
          position: 'top',
        },
        {
          targetId: TEMPO_TARGETS.TAG_VIEW_ENTRIES,
          title: 'Tagged Entries',
          description: 'All ledger entries with this tag. Click any entry to view its full detail.',
          position: 'top',
        },
      ],
    },
  },

  // ---------------------------------------------------------------------------
  // MILESTONE CELEBRATIONS
  // ---------------------------------------------------------------------------
  {
    id: TEMPO_STEPS.FIRST_TASK,
    variant: 'milestone-toast',
    triggers: [{ type: 'milestone', milestone: 'tasks_created', threshold: 1 }],
    completion: { type: 'dismiss' },
    prerequisites: [],
    group: 'milestones',
    isPremium: false,
    content: {
      title: 'First Task Captured',
      description: 'Add a few more, then create a Focus Session to start working through them.',
    },
  },

  {
    id: TEMPO_STEPS.FIVE_TASKS,
    variant: 'milestone-toast',
    triggers: [{ type: 'milestone', milestone: 'tasks_created', threshold: 5 }],
    completion: { type: 'dismiss' },
    prerequisites: [TEMPO_STEPS.FIRST_TASK],
    group: 'milestones',
    isPremium: false,
    content: {
      title: 'Building Momentum',
      description: 'Five tasks queued up. Head to Sessions to turn them into a focused work block.',
    },
  },

  {
    id: TEMPO_STEPS.FIRST_SESSION,
    variant: 'milestone-toast',
    triggers: [{ type: 'milestone', milestone: 'sessions_completed', threshold: 1 }],
    completion: { type: 'dismiss' },
    prerequisites: [],
    group: 'milestones',
    isPremium: false,
    content: {
      title: 'Session Complete',
      description:
        'Great focus. Write a debrief to capture how it went — patterns emerge over time.',
    },
  },

  {
    id: TEMPO_STEPS.THREE_SESSIONS,
    variant: 'milestone-toast',
    triggers: [{ type: 'milestone', milestone: 'sessions_completed', threshold: 3 }],
    completion: { type: 'dismiss' },
    prerequisites: [TEMPO_STEPS.FIRST_SESSION],
    group: 'milestones',
    isPremium: false,
    content: {
      title: 'Finding Your Tempo',
      description: 'Three sessions down. Check Your Tempo for productivity insights and trends.',
    },
  },

  {
    id: TEMPO_STEPS.FIRST_DEBRIEF,
    variant: 'milestone-toast',
    triggers: [{ type: 'milestone', milestone: 'debriefs_created', threshold: 1 }],
    completion: { type: 'dismiss' },
    prerequisites: [],
    group: 'milestones',
    isPremium: false,
    content: {
      title: 'First Reflection',
      description: 'The more you reflect, the sharper your patterns become. Keep it up.',
    },
  },

  {
    id: TEMPO_STEPS.TEN_TASKS_COMPLETE,
    variant: 'milestone-toast',
    triggers: [{ type: 'milestone', milestone: 'tasks_completed', threshold: 10 }],
    completion: { type: 'dismiss' },
    prerequisites: [],
    group: 'milestones',
    isPremium: false,
    content: {
      title: '10 Tasks Done',
      description: "You're in the groove. Less planning, more doing — that's the Tempo way.",
    },
  },

  // ---------------------------------------------------------------------------
  // PREMIUM SPOTLIGHTS (organic discovery)
  // ---------------------------------------------------------------------------
  {
    id: TEMPO_STEPS.PREMIUM_SESSION_AI,
    variant: 'premium-teaser',
    triggers: [{ type: 'route', path: '/tempo/sessions' }],
    completion: { type: 'dismiss' },
    prerequisites: [TEMPO_STEPS.SESSIONS_WALKTHROUGH],
    group: 'premium',
    isPremium: true,
    content: {
      title: 'AI Session Planning',
      description:
        'AI analyzes your queue — priorities, durations, energy levels — and builds an optimized session plan in seconds.',
      featureName: 'tempo_extras',
      valueProposition: 'Stop planning sessions manually. Let AI handle the logistics.',
      ctaLabel: 'Unlock AI Features',
      secondaryLabel: 'Maybe Later',
    },
  },

  {
    id: TEMPO_STEPS.PREMIUM_WEEKLY_REPORTS,
    variant: 'premium-teaser',
    triggers: [{ type: 'route', path: '/tempo/insights' }],
    completion: { type: 'dismiss' },
    prerequisites: [TEMPO_STEPS.YOUR_TEMPO_INTRO],
    group: 'premium',
    isPremium: true,
    content: {
      title: 'AI Weekly Reports',
      description:
        'Get AI-generated weekly summaries of your productivity, accomplishments, and areas for improvement.',
      featureName: 'tempo_extras',
      valueProposition: 'Your week, summarized. Share with your manager or keep for yourself.',
      ctaLabel: 'Unlock AI Features',
      secondaryLabel: 'Maybe Later',
    },
  },

  {
    id: TEMPO_STEPS.PREMIUM_SYNC,
    variant: 'premium-teaser',
    triggers: [{ type: 'manual' }], // Triggered from settings sidebar
    completion: { type: 'dismiss' },
    prerequisites: [],
    group: 'premium',
    isPremium: true,
    content: {
      title: 'Cloud Sync',
      description:
        'Your tasks, sessions, and ledger — synced across all your devices. Encrypted end-to-end.',
      featureName: 'sync',
      valueProposition: 'Start on your phone, continue on your laptop. Your data follows you.',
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
    name: 'tasks_created',
    thresholds: [
      { value: 1, stepId: TEMPO_STEPS.FIRST_TASK },
      { value: 5, stepId: TEMPO_STEPS.FIVE_TASKS },
    ],
  },
  {
    name: 'tasks_completed',
    thresholds: [{ value: 10, stepId: TEMPO_STEPS.TEN_TASKS_COMPLETE }],
  },
  {
    name: 'sessions_created',
    thresholds: [],
  },
  {
    name: 'sessions_completed',
    thresholds: [
      { value: 1, stepId: TEMPO_STEPS.FIRST_SESSION },
      { value: 3, stepId: TEMPO_STEPS.THREE_SESSIONS },
    ],
  },
  {
    name: 'entries_created',
    thresholds: [],
  },
  {
    name: 'brain_dumps_processed',
    thresholds: [],
  },
  {
    name: 'debriefs_created',
    thresholds: [{ value: 1, stepId: TEMPO_STEPS.FIRST_DEBRIEF }],
  },
];

// =============================================================================
// EXISTING USER DETECTION
// =============================================================================

/**
 * Detect if the user has existing Tempo data.
 *
 * Checks multiple localStorage keys to determine if this is an established user
 * who should skip onboarding. Returns true if ANY meaningful data exists.
 */
function detectExistingTempoUser(): boolean {
  try {
    // Check unified engine first (primary source of truth)
    const engine = getTacoSyncEngine();
    if (engine) {
      const queueTasks = engine.read('tempo.queue.tasks');
      if (Array.isArray(queueTasks) && queueTasks.length > 0) return true;

      const ledger = engine.read('tempo.ledger');
      if (
        ledger &&
        (ledger as Record<string, unknown>).entries &&
        Array.isArray((ledger as Record<string, unknown>).entries) &&
        ((ledger as Record<string, unknown>).entries as unknown[]).length > 0
      ) {
        return true;
      }

      const sessions = engine.read('tempo.sessions');
      if (sessions && typeof sessions === 'object' && Object.keys(sessions).length > 0) return true;

      const yourTempo = engine.read('tempo.yourTempo');
      if (
        yourTempo &&
        (yourTempo as Record<string, unknown>).debriefs &&
        Array.isArray((yourTempo as Record<string, unknown>).debriefs) &&
        ((yourTempo as Record<string, unknown>).debriefs as unknown[]).length > 0
      ) {
        return true;
      }
    }

    // Deprecated localStorage fallback checks (for users not yet migrated)
    const queueTasksLs = localStorage.getItem('tempo_queue_tasks');
    if (queueTasksLs) {
      const parsed = JSON.parse(queueTasksLs);
      if (Array.isArray(parsed) && parsed.length > 0) return true;
    }

    const ledgerLs = localStorage.getItem('tempo_ledger');
    if (ledgerLs) {
      const parsed = JSON.parse(ledgerLs);
      if (parsed && parsed.entries && Array.isArray(parsed.entries) && parsed.entries.length > 0) {
        return true;
      }
    }

    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && key.startsWith('session-') && !key.endsWith('-timer')) {
        const value = localStorage.getItem(key);
        if (value) return true;
      }
    }

    const yourTempoLs = localStorage.getItem('tempo_your_tempo');
    if (yourTempoLs) {
      const parsed = JSON.parse(yourTempoLs);
      if (
        parsed &&
        parsed.debriefs &&
        Array.isArray(parsed.debriefs) &&
        parsed.debriefs.length > 0
      ) {
        return true;
      }
    }

    return false;
  } catch {
    // If anything fails during detection, treat as existing user (safer)
    return true;
  }
}

// =============================================================================
// CONFIG EXPORT
// =============================================================================

export const TEMPO_ONBOARDING_STORAGE_KEY = 'tempo_onboarding';

export const tempoOnboardingConfig: OnboardingConfig = {
  storageKey: TEMPO_ONBOARDING_STORAGE_KEY,
  steps,
  milestones,
  version: 1,
  detectExistingUser: detectExistingTempoUser,
};

// =============================================================================
// VIEW GROUP MAPPINGS
// =============================================================================

/** Maps route paths to their onboarding group */
export const ROUTE_TO_GROUP: Record<string, string> = {
  '/tempo/queue': 'queue',
  '/tempo/sessions': 'sessions',
  '/tempo/ledger': 'ledger',
  '/tempo/braindump': 'braindump',
  '/tempo/insights': 'insights',
};

/**
 * Resolve a route path to its onboarding group.
 * Handles exact matches, pattern matches, and prefix matches.
 *
 * Tag sub-views (composition/collection/tag-view) share the same URL pattern
 * (/tempo/ledger/tag/{name}), so the group cannot be determined from the URL alone.
 * The caller must pass a `tagType` hint for disambiguation. Without a hint,
 * the generic 'tag-view' group is returned.
 */
export function resolveRouteGroup(
  route: string,
  tagType?: 'composition' | 'collection' | 'tag'
): string | undefined {
  // Exact match first
  if (ROUTE_TO_GROUP[route]) return ROUTE_TO_GROUP[route];

  // Active session: /tempo/sessions/{date}
  if (/^\/tempo\/sessions\/\d{4}-\d{2}-\d{2}/.test(route)) {
    return 'active-session';
  }

  // Tag aggregator: /tempo/ledger/tag/{tagName}
  if (/^\/tempo\/ledger\/tag\//.test(route)) {
    if (tagType === 'composition') return 'composition';
    if (tagType === 'collection') return 'collection';
    return 'tag-view';
  }

  // Entry detail: /tempo/ledger/{uuid}
  if (/^\/tempo\/ledger\/[a-f0-9-]{36}/.test(route)) {
    return 'entry-detail';
  }

  return undefined;
}

/** Maps groups to their display names (for walkthrough prompt) */
export const GROUP_DISPLAY_NAMES: Record<string, string> = {
  queue: 'the Queue',
  sessions: 'Focus Sessions',
  'active-session': 'Your Focus Session',
  ledger: 'the Ledger',
  braindump: 'Brain Dump',
  insights: 'Your Tempo',
  'entry-detail': 'Entry Detail',
  composition: 'Composition Dashboard',
  collection: 'Collection View',
  'tag-view': 'Tag View',
};
