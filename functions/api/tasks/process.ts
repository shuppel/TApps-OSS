import { z } from 'zod';
import { generateCompletion } from '../../lib/ai/provider';
import { resolveModelForFeature } from '../../lib/ai/model-registry';
import { authorizeSubscriptionFeature } from '../../lib/auth-middleware';
import { tasksLog } from '../../lib/logger';
import type {
  TaskType,
  TaskCategory,
  StoryType,
  TaskComplexity,
  TaskBreak,
  ProcessedTask,
  ProcessedStory,
  TimeBoxType,
  APIProcessResponse,
  APIProcessedStory,
} from '../../../apps/app/tempo/src/components/tempo/lib/types';
import {
  transformTaskData,
  isProcessedTask,
  isProcessedStory,
} from '../../../apps/app/tempo/src/components/tempo/lib/transformUtils';

// Replace the custom ProcessedResponseFromAI with the shared API type
// Define a type that represents the structure we expect from Fireworks AI response
type ProcessedResponseFromAI = APIProcessResponse;

// Cloudflare Pages Function for /api/tasks/process
// Handles AI processing of task lists into organized stories

interface Env extends Record<string, string | undefined> {
  TACO_ENV?: 'production' | 'staging' | 'preview';
  FIREWORKS_API_KEY?: string;
  JWT_SECRET: string;
  AUTH_DB: any;
  BILLING_DB: any;
}

// Input validation schema
const RequestSchema = z.object({
  tasks: z.array(z.string()).min(1, 'At least one task is required'),
});

// Renamed to ProjectCategory to avoid confusion with TaskCategory (task types)
export type ProjectCategory =
  | 'UX'
  | 'API'
  | 'Development'
  | 'Testing'
  | 'Documentation'
  | 'Refactoring'
  | 'Learning'
  | 'Project Management'
  | 'Planning'
  | 'Research';

interface TaskAnalysis {
  hasTimeEstimate: boolean;
  suggestedDuration?: number;
  type: StoryType;
  complexity: TaskComplexity;
  projectType?: string;
  category?: ProjectCategory;
}

interface PreprocessedTask {
  originalText: string;
  processedText: string;
  isFrog: boolean;
}

function preprocessTask(task: string): PreprocessedTask {
  // Match FROG with common misspellings and variations
  const frogPattern = /\b(FROG|FR0G|FROGG|FROGGY)\b/i;
  const isFrog = frogPattern.test(task);

  // Remove the FROG keyword and clean up the text
  const processedText = task.replace(frogPattern, '').replace(/\s+/g, ' ').trim();

  return {
    originalText: task,
    processedText,
    isFrog,
  };
}

function analyzeTaskText(task: string): TaskAnalysis {
  const timePatterns = [/(\d+)\s*(?:hour|hr|h)s?/i, /(\d+)\s*(?:minute|min|m)s?/i, /(\d+):(\d+)/];

  const hasExplicitTime = timePatterns.some((pattern) => pattern.test(task));
  const isMilestone = /milestone|deadline|by|due|complete by/i.test(task);
  const complexityIndicators = task.split(' ').length;

  // Extract project name if it exists (e.g., "Nurture:", "Retool:", etc.)
  const projectMatch = task.match(/^([^:]+):/i);
  const project = projectMatch ? projectMatch[1].trim() : undefined;

  // Identify task category based on keywords
  const categoryKeywords = {
    UX: /UX|user experience|interface|design|mockup|wireframe/i,
    API: /API|endpoint|backend|database|integration/i,
    Development: /develop|implement|code|build|create/i,
    Testing: /test|QA|verify|validate/i,
    Documentation: /document|docs|readme|wiki/i,
    Refactoring: /refactor|cleanup|optimize|improve/i,
    Learning: /learn|educate|training|workshop/i,
    'Project Management': /manage|coordinate|plan|schedule/i,
    Planning: /strategy|architecture|roadmap/i,
    Research: /investigate|analyze|study|explore/i,
  } as const;

  const category = Object.entries(categoryKeywords).find(([_, pattern]) =>
    pattern.test(task)
  )?.[0] as ProjectCategory | undefined;

  return {
    hasTimeEstimate: hasExplicitTime,
    type: isMilestone ? 'milestone' : hasExplicitTime ? 'timeboxed' : 'flexible',
    complexity: complexityIndicators <= 5 ? 'low' : complexityIndicators <= 10 ? 'medium' : 'high',
    projectType: project,
    category,
  };
}

const DURATION_RULES = {
  MIN_DURATION: 15, // Minimum duration for any task
  BLOCK_SIZE: 5, // All durations must be multiples of 5
  MAX_DURATION: 180, // Maximum duration for a single task
} as const;

function roundToNearestBlock(duration: number): number {
  return Math.max(
    DURATION_RULES.MIN_DURATION,
    Math.round(duration / DURATION_RULES.BLOCK_SIZE) * DURATION_RULES.BLOCK_SIZE
  );
}

function validateTaskDuration(duration: number): boolean {
  // Must be at least minimum duration and a multiple of block size
  return (
    duration >= DURATION_RULES.MIN_DURATION &&
    duration % DURATION_RULES.BLOCK_SIZE === 0 &&
    duration <= DURATION_RULES.MAX_DURATION
  );
}

function estimateTaskDuration(task: string, analysis: TaskAnalysis): number {
  if (analysis.hasTimeEstimate) {
    // Expanded time extraction patterns to handle more formats
    const hourPatterns = [
      /(\d+)\s*(?:hour|hr|h)s?/i, // Basic hour pattern (2 hours, 2hr, 2h)
      /(\d+)\s*(?:hour|hr|h)s?\s*(?:of|for|on|in)\s+(?:work|working)/i, // Format: "2 hours of work on"
      /(\d+)\s*(?:hour|hr|h)s?\s*(?:work|working)/i, // Format: "2 hours working on"
    ];

    const minuteMatch = /(\d+)\s*(?:minute|min|m)s?/i.exec(task);
    const timeMatch = /(\d+):(\d+)/.exec(task);

    let duration = 0;

    // Try all hour patterns
    for (const pattern of hourPatterns) {
      const hourMatch = pattern.exec(task);
      if (hourMatch) {
        duration = parseInt(hourMatch[1]) * 60;
        break; // Found a match, stop checking patterns
      }
    }

    // Add minutes if present
    if (minuteMatch) duration += parseInt(minuteMatch[1]);

    // Or use time format
    if (timeMatch) duration = parseInt(timeMatch[1]) * 60 + parseInt(timeMatch[2]);

    // Ensure minimum viable duration
    return Math.max(15, duration);
  }

  // Base duration by complexity
  const baseDuration = {
    low: 25, // Minimum viable duration for a focused task
    medium: 45, // Good for standard complexity tasks
    high: 90, // Complex tasks that might need splitting
  }[analysis.complexity];

  // Adjust based on category
  const categoryMultipliers: Record<ProjectCategory, number> = {
    UX: 1.2, // UX tasks often need more time for iteration
    API: 1.3, // API work typically requires testing and documentation
    Development: 1.0,
    Testing: 0.8, // Testing tasks are usually more straightforward
    Documentation: 0.7,
    Refactoring: 1.4, // Refactoring can uncover unexpected complexities
    Learning: 1.0,
    'Project Management': 1.2,
    Planning: 1.5,
    Research: 1.3,
  };

  const multiplier = analysis.category ? categoryMultipliers[analysis.category] : 1.0;
  const suggestedDuration = Math.round(baseDuration * multiplier);

  // Ensure minimum viable duration
  return Math.max(15, suggestedDuration);
}

// Validation schemas for AI responses
const TaskGroupSchema = z.object({
  project: z.string(),
  feature: z.string(),
  category: z.enum([
    'UX',
    'API',
    'Development',
    'Testing',
    'Documentation',
    'Refactoring',
    'Learning',
    'Project Management',
    'Planning',
    'Research',
  ]),
  relatedTasks: z.array(z.number()),
  dependencies: z.array(z.number()).optional(),
  reasoning: z.string(),
});

const StructureAnalysisSchema = z.object({
  taskGroups: z.array(TaskGroupSchema),
});

const TaskBreakSchema = z.object({
  after: z.number(),
  duration: z.number(),
  reason: z.string(),
});

// Get the allowed task categories excluding 'break'
const ALLOWED_TASK_CATEGORIES: Exclude<TaskCategory, 'break'>[] = [
  'focus',
  'learning',
  'review',
  'research',
  'social',
];

// Priority levels for tasks
const ALLOWED_PRIORITIES = ['urgent', 'high', 'medium', 'low'] as const;

// Difficulty levels for tasks
const ALLOWED_DIFFICULTY_LEVELS = ['low', 'medium', 'high'] as const;

const ProcessedTaskSchema = z.object({
  id: z.string(),
  title: z.string(),
  // Duration can be 0 for decomposed parent tasks (containers)
  duration: z.number().min(0).default(DURATION_RULES.MIN_DURATION),
  isFrog: z.boolean(),
  taskCategory: z.enum(ALLOWED_TASK_CATEGORIES as [string, ...string[]]),
  projectType: z.string().optional(),
  isFlexible: z.boolean(),
  suggestedBreaks: z.array(TaskBreakSchema).default([]),
  needsSplitting: z.boolean().optional(),
  // New fields for enhanced task extraction
  priority: z.enum(ALLOWED_PRIORITIES).default('medium'),
  difficulty: z.enum(ALLOWED_DIFFICULTY_LEVELS).optional(),
  tags: z.array(z.string()).default([]),
  dueDate: z.string().nullish(), // ISO date string YYYY-MM-DD (null, undefined, or string)

  // Mentions extracted from task text (names of people/orgs mentioned with @name)
  mentions: z
    .array(
      z.object({
        entryName: z.string(),
      })
    )
    .default([]),

  // Task decomposition fields
  /** True if this task was decomposed into subtasks (parent is a container with duration=0) */
  isDecomposed: z.boolean().optional(),
  /** If this is a subtask, references the parent task ID */
  parentTaskId: z.string().optional(),
  /** If this is a decomposed parent, contains the subtask IDs */
  subtaskIds: z.array(z.string()).optional(),
});

// Get the allowed story types
const ALLOWED_STORY_TYPES: StoryType[] = ['timeboxed', 'flexible', 'milestone'];

const StorySchema = z.object({
  title: z.string(),
  summary: z.string(),
  icon: z.string(),
  estimatedDuration: z.number(),
  type: z.enum(ALLOWED_STORY_TYPES as [string, ...string[]]),
  projectType: z.string(),
  category: z.string(),
  tasks: z.array(ProcessedTaskSchema),
  needsBreaks: z.boolean().optional(),
  originalTitle: z.string().optional(),
});

const ProcessedDataSchema = z.object({
  stories: z.array(StorySchema),
});

// =============================================================================
// EVENT EXTRACTION - For calendar events detected in brain dump
// =============================================================================

/**
 * Processed event extracted from brain dump text.
 * These become LedgerEntry objects with type='event' when the session is created.
 */
const ProcessedEventSchema = z.object({
  id: z.string(),
  /** Event title (e.g., "Meeting with John", "Team standup") */
  title: z.string(),
  /** ISO date string YYYY-MM-DD */
  date: z.string(),
  /** Time in HH:mm format (24-hour), optional */
  time: z
    .string()
    .regex(/^\d{2}:\d{2}$/)
    .optional(),
  /** Duration in minutes, defaults to 30 */
  durationMinutes: z.number().min(5).max(480).default(30),
  /** Location or virtual link mentioned */
  location: z.string().optional(),
  /** Whether this appears to be a virtual meeting */
  isVirtual: z.boolean().default(false),
  /** Names of attendees mentioned (will be matched to Ledger entries) */
  attendees: z.array(z.string()).default([]),
  /** Description/context from the original text */
  description: z.string().optional(),
  /** Whether this seems to be a recurring event (e.g., "weekly standup") */
  isRecurring: z.boolean().default(false),
  /** If recurring, suggested frequency */
  recurrenceHint: z.enum(['daily', 'weekly', 'biweekly', 'monthly']).optional(),
  /** Original text that was parsed */
  originalText: z.string(),
  /** Indices of related stories (for linking tasks to events) */
  relatedStoryIndices: z.array(z.number().int().min(0)).default([]),
});

export type ProcessedEvent = z.infer<typeof ProcessedEventSchema>;

const ProcessedDataWithEventsSchema = z.object({
  stories: z.array(StorySchema),
  events: z.array(ProcessedEventSchema).default([]),
});

class TaskProcessingError extends Error {
  constructor(
    message: string,
    public readonly code: string,
    public readonly details?: unknown
  ) {
    super(message);
    this.name = 'TaskProcessingError';
  }
}

export async function onRequestPost(context: { request: Request; env: Env }) {
  const { request, env } = context;

  // Validate authentication and check tempo_extras subscription
  const authResult = await authorizeSubscriptionFeature(request, env, {
    requiredProducts: ['tempo_extras'],
  });

  if (!authResult.success) {
    return authResult.response;
  }

  // Check Fireworks API key configuration
  if (!env.FIREWORKS_API_KEY) {
    return new Response(
      JSON.stringify({
        error: 'API key not configured on server',
        code: 'MISSING_API_KEY',
      }),
      {
        status: 500,
        headers: { 'Content-Type': 'application/json' },
      }
    );
  }

  try {
    // Parse and validate request body
    const body = await request.json().catch(() => ({}));

    try {
      await RequestSchema.parseAsync(body);
    } catch (error) {
      tasksLog.error('Request validation failed:', error);
      return new Response(
        JSON.stringify({
          error: 'Invalid request format',
          code: 'VALIDATION_ERROR',
          details: error instanceof z.ZodError ? error.errors : error,
        }),
        {
          status: 400,
          headers: { 'Content-Type': 'application/json' },
        }
      );
    }

    try {
      tasksLog.info(`Processing ${body.tasks.length} tasks:`, body.tasks);

      // Resolve the model for task processing
      const modelConfig = resolveModelForFeature('task_process');
      if (!modelConfig) {
        throw new TaskProcessingError(
          'Failed to resolve AI model for task processing',
          'MODEL_RESOLUTION_ERROR'
        );
      }

      // Send task list to Fireworks AI for processing
      const response = await generateCompletion(
        {
          model: modelConfig.model,
          messages: [
            {
              role: 'system',
              content:
                'You are an expert at analyzing tasks and organizing them into cohesive stories/epics. Extract structure, categorize, estimate time, and provide organization hints.',
            },
            {
              role: 'user',
              content: `Create a structured task plan from this brain dump of tasks:
${body.tasks.join('\n')}

Today's date is: ${new Date().toISOString().split('T')[0]}

Rules:
1. Group similar tasks into cohesive stories based on project/topic
2. Each story should have 1-5 tasks
3. Mark high priority tasks with isFrog=true
4. Parse time estimates from task descriptions when available
5. Use these task categories:
   - focus: deep focus work
   - learning: studying or learning new material
   - review: reviewing or providing feedback
   - research: exploring or investigating options

6. PRIORITY EXTRACTION - Infer priority from urgency keywords:
   - "urgent": ASAP, urgent, critical, emergency, blocking, immediately
   - "high": important, priority, must, need to, crucial, essential
   - "medium": should, want to, would like (default if unclear)
   - "low": when possible, eventually, someday, nice to have, backlog

7. TAG EXTRACTION - Extract tags from:
   - Project names (e.g., "Nurture:", "TACo:", "Retool:")
   - Hashtags (e.g., "#frontend", "#urgent")
   - Category keywords (e.g., "API", "UX", "docs")
   - Return as array of lowercase strings without # or : prefixes

8. DUE DATE EXTRACTION - Parse deadlines and return as YYYY-MM-DD:
   - Explicit dates: "Jan 15", "1/15", "2026-01-15"
   - Relative: "today", "tomorrow", "EOD" (today), "by Thursday", "next week", "this Friday"
   - Only include if a deadline is mentioned; omit if no deadline specified

9. DIFFICULTY - Assess task complexity:
    - "low": simple, quick, straightforward tasks
    - "medium": moderate complexity, some thought required
    - "high": complex, challenging, requires significant effort

10. MENTION EXTRACTION - Extract @mentions from task text:
    - Pattern: @name (e.g., @john, @sarah, @marketing-team)
    - Extract the name AFTER the @ symbol (alphanumeric, hyphens, underscores only)
    - Return as array of objects with entryName (NOT entryId - IDs will be matched on frontend)
    - Only include if @mention is present in task description; omit if none

    Examples:
    - "Review @john's PR" -> mentions: [{ entryName: "john" }]
    - "Discuss with @sarah and @marketing-team" -> mentions: [{ entryName: "sarah" }, { entryName: "marketing-team" }]
    - "Fix the login bug" -> mentions: []

11. TASK DECOMPOSITION - Break down large/complex tasks into meaningful subtasks:
    
    TRIGGERS (decompose if ANY are true):
    - Duration estimate > 50 minutes (more than 2 pomodoro sessions)
    - Task description mentions multiple distinct actions or steps
    - Complexity is "high" with vague or broad description
    - Keywords suggesting scope: "implement", "build", "create", "refactor", "redesign", "overhaul"
    
    When decomposing a task:
    a) Create a PARENT task with:
       - isDecomposed: true
       - duration: 0 (parent is just a container)
       - subtaskIds: array of the subtask UUIDs you create
    
    b) Create 2-5 SUBTASKS, each with:
       - parentTaskId: the parent task's UUID
       - duration: 15-30 minutes each (one pomodoro or less)
       - Concrete, actionable title describing the specific work
       - Sequential order (what to do first, second, etc.)
    
    SUBTASK NAMING RULES:
    - NEVER use generic names like "Part 1 of 3", "Section A", "Phase 1"
    - DO use action verbs: "Set up...", "Implement...", "Write...", "Test...", "Review..."
    - DO be specific about what that step accomplishes
    
    Example decomposition:
    Input: "Build user authentication system - 2 hours"
    Output:
    - Parent: { id: "parent-uuid", title: "Build user authentication system", isDecomposed: true, duration: 0, subtaskIds: ["sub1", "sub2", "sub3", "sub4", "sub5"] }
    - Subtask 1: { id: "sub1", title: "Define auth database schema and user model", duration: 25, parentTaskId: "parent-uuid" }
    - Subtask 2: { id: "sub2", title: "Implement login and logout API endpoints", duration: 30, parentTaskId: "parent-uuid" }
    - Subtask 3: { id: "sub3", title: "Add JWT token generation and validation", duration: 25, parentTaskId: "parent-uuid" }
    - Subtask 4: { id: "sub4", title: "Create auth middleware for protected routes", duration: 25, parentTaskId: "parent-uuid" }
    - Subtask 5: { id: "sub5", title: "Test auth flow end-to-end", duration: 20, parentTaskId: "parent-uuid" }
    
    DO NOT decompose:
    - Tasks already < 50 minutes (unless explicitly complex)
    - Simple, single-action tasks regardless of stated duration
    - Tasks that are already specific and actionable

11. EVENT EXTRACTION - Identify calendar events/meetings separately from tasks:
    Event indicators:
    - "meeting with X", "call with X", "1:1 with X", "sync with X"
    - "standup", "retro", "sprint planning", "demo", "review meeting"
    - "interview", "coffee chat", "lunch with X", "dinner with X"
    - "appointment at X", "doctor at X", "dentist"
    - Specific time mentions: "at 2pm", "at 14:00", "from 3-4pm"
    
    For each event extract:
    - title: Clear name for the event
    - date: CRITICAL DATE DEFAULTING RULES:
      * DEFAULT TO TODAY (the date shown above) unless a DIFFERENT date is EXPLICITLY stated
      * "today", "this afternoon", "at 3pm", "later", or NO date mentioned = USE TODAY
      * "tomorrow" = today + 1 day
      * "next week", "next Monday", "this Friday" = calculate from today
      * "January 15", "1/15", "2026-01-15" = use that specific date
      * NEVER infer a future date just because a time is given - time alone means TODAY
    - time: HH:mm in 24-hour format if mentioned
    - durationMinutes: Estimated duration (default 30, use 60 for meetings, 15 for standups)
    - location: Physical location or meeting link if mentioned
    - isVirtual: true if Zoom/Meet/Teams/video/virtual mentioned
    - attendees: Array of person names mentioned (e.g., ["John", "Sarah"])
    - description: Any additional context
    - isRecurring: true if "weekly", "daily", "every Monday", etc.
    - recurrenceHint: "daily" | "weekly" | "biweekly" | "monthly" if recurring
    - originalText: The original text that was identified as an event
    - relatedStoryIndices: Array of 0-based indices into the "stories" array for tasks related to this event (e.g., preparation, follow-up, or same topic/attendees)
    
    IMPORTANT: Events should NOT also appear as tasks. If something is a meeting/event, extract it ONLY as an event.
    IMPORTANT: Link related stories when tasks mention the same topic, attendees, or are clearly prep/follow-up for the event.
    CRITICAL: taskCategory MUST be one of: "focus", "learning", "review", "research", "social". Do NOT use values like "health", "errand", "admin", "personal", "chore", etc. Map tasks to the closest valid category.

Provide the result as a JSON object with this EXACT structure:
{
  "stories": [
    {
      "title": "Story title",
      "summary": "Brief description",
      "icon": "Emoji representing the story",
      "estimatedDuration": number (total minutes - sum of all task durations),
      "type": "timeboxed" | "flexible" | "milestone",
      "projectType": "Project type or area",
      "category": "General category",
      "tasks": [
        {
          "id": "UUID (generate a unique ID for each task)",
          "title": "Task title (descriptive action, NOT 'Part 1 of X')",
          "duration": number (minutes; 0 if isDecomposed=true, otherwise 15-30 for subtasks),
          "isFrog": boolean (true for high priority),
          "taskCategory": "focus" | "learning" | "review" | "research" | "social",
          "projectType": "string (optional)",
          "isFlexible": boolean,
          "priority": "urgent" | "high" | "medium" | "low",
          "difficulty": "low" | "medium" | "high",
          "tags": ["tag1", "tag2"],
          "dueDate": "YYYY-MM-DD (only if deadline mentioned)",
          "mentions": [{ "entryName": "name1" }, { "entryName": "name2" }] (@mentions from task text),
          "suggestedBreaks": [],
          "isDecomposed": boolean (true ONLY for parent tasks that were broken into subtasks),
          "parentTaskId": "UUID of parent task (ONLY for subtasks)",
          "subtaskIds": ["array of subtask UUIDs (ONLY for decomposed parent tasks)"]
        }
      ]
    }
  ],
  "events": [
    {
      "id": "UUID",
      "title": "Event title",
      "date": "YYYY-MM-DD (DEFAULT TO TODAY unless different date explicitly stated)",
      "time": "HH:mm (optional)",
      "durationMinutes": number (default 30),
      "location": "string (optional)",
      "isVirtual": boolean,
      "attendees": ["Person Name 1", "Person Name 2"],
      "description": "string (optional)",
      "isRecurring": boolean,
      "recurrenceHint": "daily" | "weekly" | "biweekly" | "monthly" (optional),
      "originalText": "Original brain dump text for this event",
      "relatedStoryIndices": [0, 2] (optional - indices of related stories)
    }
  ]
}`,
            },
          ],
          temperature: 0.3,
          maxTokens: 4000,
        },
        env
      );

      // Log token usage
      if (response.usage) {
        const totalTokens = response.usage.inputTokens + response.usage.outputTokens;
        tasksLog.info('Task processing completed', {
          model: response.model,
          inputTokens: response.usage.inputTokens,
          outputTokens: response.usage.outputTokens,
          totalTokens,
        });
      }

      // Extract the response content
      const responseText = response.content;
      if (!responseText) {
        throw new TaskProcessingError(
          'Invalid API response format',
          'API_RESPONSE_ERROR',
          'Response content is empty'
        );
      }

      // Log the raw response for debugging
      tasksLog.info('Raw response:', responseText);

      let processedData: ProcessedResponseFromAI;
      try {
        // Attempt to extract and parse JSON
        const jsonMatch = responseText.match(/\{[\s\S]*\}/);
        if (!jsonMatch) {
          throw new Error('No JSON object found in response');
        }

        const jsonText = jsonMatch[0];
        // Type assertion for the parsed data
        const parsedData = JSON.parse(jsonText) as { stories?: unknown[]; events?: unknown[] };

        // Create processedData with proper type handling
        processedData = {
          stories: (parsedData.stories || []).map((story: any) => ({
            ...story,
            tasks: Array.isArray(story.tasks) ? story.tasks.map(transformTaskData) : [],
          })),
          // Include events in the response
          events: (parsedData.events || []).map((event: any) => ({
            ...event,
            // Ensure required fields have defaults
            durationMinutes: event.durationMinutes || 30,
            isVirtual: event.isVirtual || false,
            attendees: event.attendees || [],
            isRecurring: event.isRecurring || false,
            relatedStoryIndices: event.relatedStoryIndices || [],
          })),
        };

        // Add UUIDs for any tasks that don't have IDs (immutable)
        processedData.stories.forEach((story: { tasks: { id?: string }[] }) => {
          story.tasks = story.tasks.map((task: { id?: string }) =>
            task.id ? task : { ...task, id: crypto.randomUUID() }
          );
        });

        // Add UUIDs for any events that don't have IDs
        if (processedData.events && processedData.events.length > 0) {
          processedData.events = processedData.events.map((event) => {
            if (!event.id) {
              return { ...event, id: crypto.randomUUID() };
            }
            return event;
          });
          tasksLog.info(`Extracted ${processedData.events.length} events from brain dump`);
        }

        // Validate task durations and ensure decomposition fields are set correctly
        processedData.stories.forEach((story: { tasks: { id?: string }[] }) => {
          story.tasks.forEach(
            (task: {
              id?: string;
              duration?: number;
              suggestedBreaks?: unknown[];
              needsSplitting?: boolean;
              title?: string;
              isDecomposed?: boolean;
              parentTaskId?: string;
              subtaskIds?: string[];
            }) => {
              // Skip duration processing for decomposed parent tasks (they're containers with duration=0)
              if (task.isDecomposed) {
                task.duration = 0;
                task.suggestedBreaks = [];
                tasksLog.info(
                  `Parent task "${task.title}" decomposed into ${task.subtaskIds?.length || 0} subtasks`
                );
                return;
              }

              // Round durations to the nearest 5 minutes
              if (task.duration) {
                task.duration = roundToNearestBlock(task.duration);
              }

              // Add suggestedBreaks if not present
              if (!task.suggestedBreaks) {
                task.suggestedBreaks = [];
              }

              // Add break suggestion for longer tasks (non-decomposed)
              // This is a fallback in case AI didn't decompose a long task
              if (task.duration && task.duration >= 60 && task.suggestedBreaks.length === 0) {
                task.suggestedBreaks.push({
                  after: 25,
                  duration: 5,
                  reason: 'Short break after initial focus period',
                });

                if (task.duration >= 90) {
                  task.suggestedBreaks.push({
                    after: 70,
                    duration: 10,
                    reason: 'Longer break to maintain focus',
                  });
                }
              }

              // Log warning for long tasks that weren't decomposed (AI should have handled this)
              // We no longer force needsSplitting - the AI should decompose these
              if (task.duration && task.duration > 50 && !task.parentTaskId) {
                tasksLog.warn(
                  `Task "${task.title}" is ${task.duration}min but was not decomposed by AI`
                );
              }
            }
          );
        });

        // Check for task coverage
        const processedTaskTitles = new Set(
          processedData.stories.flatMap((story: { tasks: { title: string }[] }) =>
            story.tasks.map((task) => task.title.toLowerCase().trim())
          )
        );

        const missingTasks = body.tasks.filter(
          (task: string) => !processedTaskTitles.has(task.toLowerCase().trim())
        );

        if (missingTasks.length > 0) {
          tasksLog.warn('Some tasks were not included in the processed output:', missingTasks);
        }

        return new Response(JSON.stringify(processedData), {
          headers: { 'Content-Type': 'application/json' },
        });
      } catch (error) {
        tasksLog.error('JSON processing error:', error);
        throw new TaskProcessingError(
          'Failed to process AI response',
          'JSON_PROCESSING_ERROR',
          error
        );
      }
    } catch (error) {
      if (error instanceof TaskProcessingError) throw error;
      throw new TaskProcessingError('Story processing failed', 'PROCESSING_ERROR', error);
    }
  } catch (error) {
    tasksLog.error('Task processing error:', error);

    if (error instanceof TaskProcessingError) {
      return new Response(
        JSON.stringify({
          error: error.message,
          code: error.code,
          details: error.details,
        }),
        {
          status: 400,
          headers: { 'Content-Type': 'application/json' },
        }
      );
    }

    return new Response(
      JSON.stringify({
        error: 'Failed to process tasks',
        code: 'INTERNAL_ERROR',
        details: error instanceof Error ? error.message : 'Unknown error',
      }),
      {
        status: 500,
        headers: { 'Content-Type': 'application/json' },
      }
    );
  }
}
