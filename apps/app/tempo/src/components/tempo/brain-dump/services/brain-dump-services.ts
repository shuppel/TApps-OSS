// /features/brain-dump/services/brain-dump-services.ts
import type { DifficultyLevel } from '../../lib/types';
import type { ProcessedStory, ProcessedTask } from '../types';
import { SessionStorageService } from '../../services/session-storage.service';
import { isApiError } from '../types';
import { DURATION_RULES, roundToNearestBlock } from '../../lib/durationUtils';
import { QueueService } from '../../queue/services/queue.service';
import { ApiConfigService } from '../../services/api-config.service';
import { logger } from '@shared/auth';

const log = logger.create('BrainDump');

// Create a singleton instance of SessionStorageService
const sessionStorage = new SessionStorageService();

// Helper to determine task difficulty based on duration
const determineDifficulty = (duration: number): DifficultyLevel => {
  if (duration <= 30) return 'low';
  if (duration <= 60) return 'medium';
  return 'high';
};

const processTasks = async (taskList: string[]) => {
  // Check for BYOK (Bring Your Own Key) - user provides their own Claude API key
  const userApiKey = ApiConfigService.getClaudeApiKey();
  const authToken = localStorage.getItem('taco_session_token');

  // User needs either their own API key OR to be authenticated (for subscription)
  if (!userApiKey && !authToken) {
    throw new Error(
      'To use AI features, add your Claude API key in Settings or sign in with a Tempo Extras subscription.'
    );
  }

  const response = await fetch('/api/tasks/process', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      // Send user's API key if available (BYOK mode)
      ...(userApiKey ? { 'X-API-Key': userApiKey } : {}),
      // Send auth token for subscription mode
      ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
    },
    body: JSON.stringify({ tasks: taskList }),
  });

  // Check content type to handle empty responses
  const contentType = response.headers.get('content-type');
  let data: unknown;

  // Read response as text first to handle any content type
  const responseText = await response.text();

  // If response is empty, check if the request was successful
  if (!responseText) {
    if (!response.ok) {
      throw new Error(
        `API request failed with status ${response.status}. No response body provided. This may indicate a configuration issue with your API endpoint.`
      );
    }
    throw new Error(
      'API returned an empty response. Please check your API configuration and ensure an API key is properly set.'
    );
  }

  // Try to parse as JSON
  if (contentType && contentType.includes('application/json')) {
    try {
      data = JSON.parse(responseText);
    } catch (e) {
      throw new Error(
        `Failed to parse API response as JSON: ${e instanceof Error ? e.message : 'Unknown error'}. Response: ${responseText.substring(0, 200)}`
      );
    }
  } else if (!contentType) {
    // Content-Type is null/empty, still try to parse as JSON
    try {
      data = JSON.parse(responseText);
    } catch {
      throw new Error(
        `API response has no Content-Type header and is not valid JSON. Response: ${responseText.substring(0, 200)}`
      );
    }
  } else {
    throw new Error(
      `Invalid response type: ${contentType}. Expected JSON. Response: ${responseText.substring(0, 200)}`
    );
  }

  if (!response.ok) {
    // If the response contains error details, throw them
    if (isApiError(data)) {
      const errorDetails = data.details
        ? `\n\nDetails: ${JSON.stringify(data.details, null, 2)}`
        : '';
      throw new Error(`${data.error}${errorDetails}`);
    }
    // If it's a raw error message
    throw new Error(
      ((data as Record<string, unknown>).error as string | undefined) ||
        `Failed to process tasks (HTTP ${response.status})`
    );
  }

  // Type guard and validation
  if (typeof data !== 'object' || data === null) {
    throw new Error('Invalid API response: expected an object');
  }

  const apiResponse = data as Record<string, unknown>;

  // Ensure all tasks have a valid duration and difficulty
  if (Array.isArray(apiResponse.stories)) {
    apiResponse.stories = (apiResponse.stories as Record<string, unknown>[]).map((story) => ({
      ...story,
      tasks: ((story.tasks as Record<string, unknown>[]) || []).map((task) => {
        const validDuration = (task.duration as number) || DURATION_RULES.MIN_DURATION;
        return {
          ...task,
          duration: validDuration,
          // Add difficulty based on duration if not already present
          difficulty:
            (task.difficulty as DifficultyLevel | undefined) || determineDifficulty(validDuration),
        };
      }),
    }));
  }

  return apiResponse;
};

/**
 * Helper function to modify stories for session creation retry.
 *
 * NOTE: This function NO LONGER splits tasks into "(Part X of Y)" segments.
 * Task decomposition is now handled by the AI during brain dump processing.
 * This function only handles:
 * 1. Rounding task durations to 5-minute blocks
 * 2. Inserting breaks to prevent excessive consecutive work time
 * 3. Filtering out decomposed parent tasks (they're containers, not actual work)
 */
const modifyStoriesForRetry = (stories: ProcessedStory[], error: unknown): ProcessedStory[] => {
  // Create a deep copy to avoid mutating the original data
  const modifiedStories = JSON.parse(JSON.stringify(stories)) as ProcessedStory[];

  // Safely extract error details for logging
  const errorObj =
    typeof error === 'object' && error !== null ? (error as Record<string, unknown>) : {};
  const details =
    typeof errorObj.details === 'object' && errorObj.details !== null
      ? (errorObj.details as Record<string, unknown>)
      : {};

  log.debug('Modifying stories for retry. Error details: ' + JSON.stringify(details));

  modifiedStories.forEach((story) => {
    log.debug(`Processing story "${story.title}" with ${story.tasks.length} tasks`);

    let cumulativeWorkTime = 0;

    // Filter out decomposed parent tasks (isDecomposed=true, duration=0)
    // These are container tasks - the actual work is in their subtasks
    const workTasks = story.tasks.filter((task) => {
      if (task.isDecomposed && task.duration === 0) {
        log.debug(`Filtering out decomposed parent task: "${task.title}"`);
        return false;
      }
      return true;
    });

    // Process each task: round durations and add breaks
    story.tasks = workTasks.map((task, taskIndex) => {
      // Round duration to nearest 5-minute block (skip if already 0)
      const roundedDuration = task.duration > 0 ? roundToNearestBlock(task.duration) : 0;
      cumulativeWorkTime += roundedDuration;

      const processedTask: ProcessedTask = {
        ...task,
        duration: roundedDuration,
        difficulty: task.difficulty || determineDifficulty(roundedDuration),
        suggestedBreaks: [...(task.suggestedBreaks || [])],
      };

      // Add break if we're approaching the work time limit
      if (cumulativeWorkTime >= DURATION_RULES.MAX_WORK_WITHOUT_BREAK * 0.7) {
        // 70% threshold for preemptive breaks
        if (!processedTask.suggestedBreaks) {
          processedTask.suggestedBreaks = [];
        }
        processedTask.suggestedBreaks.push({
          after: roundedDuration,
          duration: DURATION_RULES.LONG_BREAK,
          reason: 'Break to prevent excessive work time',
        });
        cumulativeWorkTime = 0; // Reset after break
      } else if (taskIndex < workTasks.length - 1) {
        // Add short break between tasks if not the last task
        if (!processedTask.suggestedBreaks) {
          processedTask.suggestedBreaks = [];
        }
        processedTask.suggestedBreaks.push({
          after: roundedDuration,
          duration: DURATION_RULES.SHORT_BREAK,
          reason: 'Short break between tasks',
        });
      }

      return processedTask;
    });

    // Recalculate story duration with processed tasks
    recalculateStoryDuration(story);
  });

  return modifiedStories;
};

// Helper function to recalculate story duration based on tasks and breaks
function recalculateStoryDuration(story: ProcessedStory): void {
  // Calculate total duration including breaks
  const totalWorkTime = story.tasks.reduce((sum, task) => sum + task.duration, 0);
  const totalBreakTime = story.tasks.reduce(
    (sum, task) => sum + (task.suggestedBreaks?.reduce((bSum, b) => bSum + b.duration, 0) || 0),
    0
  );

  story.estimatedDuration = roundToNearestBlock(totalWorkTime + totalBreakTime);
  log.debug(
    `Recalculated duration for "${story.title}": ${story.estimatedDuration} minutes (work: ${totalWorkTime}, breaks: ${totalBreakTime})`
  );
}

const createSession = async (stories: ProcessedStory[], startTime: string, maxRetries = 10) => {
  let currentStories = [...stories];
  let retryCount = 0;
  let lastError = null;

  // Create a map of story titles (including modified ones) to original stories
  // This will help with story matching on the server side
  const titleToStoryMap = new Map<string, ProcessedStory>();

  // Pre-process the stories before first attempt - be proactive
  currentStories = modifyStoriesForRetry(currentStories, {
    details: {
      preventiveModification: true,
    },
  });

  // Build mapping of all story titles (original and split) to their original stories
  currentStories.forEach((story) => {
    // Store by current title
    titleToStoryMap.set(story.title, story);

    // If there's an original title stored, map that too
    if (story.originalTitle && story.originalTitle !== story.title) {
      titleToStoryMap.set(story.originalTitle, story);
    }

    // Also add mappings for task titles with parts
    story.tasks.forEach((task) => {
      if (task.title.includes('Part') && task.originalTitle) {
        // Create a synthetic story title that might be generated by task splitting
        const syntheticStoryTitle = `${story.title}: ${task.title}`;
        titleToStoryMap.set(syntheticStoryTitle, story);

        // Also try with just the original task title
        const baseStoryTitle = `${story.title}: ${task.originalTitle}`;
        titleToStoryMap.set(baseStoryTitle, story);
      }
    });
  });

  log.debug(`Created mapping for ${titleToStoryMap.size} potential story titles`);

  // Only validate that the totalDuration is a valid multiple of BLOCK_SIZE and above MIN_DURATION
  const totalDuration = currentStories.reduce((sum, story) => sum + story.estimatedDuration, 0);
  if (
    totalDuration < DURATION_RULES.MIN_DURATION ||
    totalDuration % DURATION_RULES.BLOCK_SIZE !== 0
  ) {
    throw new Error(
      `Invalid total duration: ${totalDuration} minutes. Must be at least ${DURATION_RULES.MIN_DURATION} minutes and a multiple of ${DURATION_RULES.BLOCK_SIZE} minutes.`
    );
  }

  while (retryCount < maxRetries) {
    try {
      log.debug(`Attempting to create session (attempt ${retryCount + 1}/${maxRetries})`);
      log.debug(`Total duration: ${totalDuration} minutes`);

      // Ensure all tasks have IDs before sending
      currentStories.forEach((story) => {
        story.tasks.forEach((task) => {
          if (!task.id) {
            task.id = crypto.randomUUID();
            log.debug(`Added missing ID to task: ${task.title}`);
          }
        });
      });

      // Add story mapping to the request
      const request = {
        stories: currentStories,
        startTime,
        storyMapping: Array.from(titleToStoryMap.keys()).map((title) => ({
          possibleTitle: title,
          originalTitle:
            titleToStoryMap.get(title)?.originalTitle || titleToStoryMap.get(title)?.title,
        })),
      };

      // Check for BYOK (Bring Your Own Key) or subscription authentication
      const userApiKey = ApiConfigService.getClaudeApiKey();
      const authToken = localStorage.getItem('taco_session_token');

      // User needs either their own API key OR to be authenticated (for subscription)
      if (!userApiKey && !authToken) {
        throw new Error(
          'To use AI features, add your Claude API key in Settings or sign in with a Tempo Extras subscription.'
        );
      }

      const response = await fetch('/api/tasks/create-session', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          // Send user's API key if available (BYOK mode)
          ...(userApiKey ? { 'X-API-Key': userApiKey } : {}),
          // Send auth token for subscription mode
          ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
        },
        body: JSON.stringify(request),
      });

      // Get the raw text first to handle potential parsing issues
      const rawText = await response.text();

      // Validate response size
      if (rawText.length > 10_000_000) {
        // 10MB limit
        throw new Error('Response too large', {
          cause: { code: 'RESPONSE_TOO_LARGE', size: rawText.length },
        });
      }

      let data;
      try {
        data = JSON.parse(rawText);
      } catch (parseError) {
        log.error('Failed to parse response as JSON: ' + String(parseError));
        log.debug(`Raw response: ${rawText.substring(0, 1000)}...`);

        // Try to recover from common JSON issues
        const cleanedText = rawText.replace(/\n/g, '').replace(/\r/g, '').replace(/\t/g, '').trim();

        try {
          data = JSON.parse(cleanedText);
        } catch (secondaryParseError) {
          throw new Error('Failed to parse API response as JSON', {
            cause: {
              code: 'PARSE_ERROR',
              originalError: parseError,
              secondaryError: secondaryParseError,
              rawResponse: rawText.substring(0, 1000) + '...', // First 1000 chars for debugging
            },
          });
        }
      }

      if (!response.ok) {
        // If the response contains error details, throw them
        if (isApiError(data)) {
          const errorDetails = data.details
            ? `\n\nDetails: ${JSON.stringify(data.details, null, 2)}`
            : '';
          throw new Error(`${data.error}${errorDetails}`, { cause: data });
        }
        // If it's a raw error message
        throw new Error(data.error || 'Failed to create session', { cause: data });
      }

      // Validate the response structure
      if (!data || typeof data !== 'object') {
        throw new Error('Invalid session response: not an object', {
          cause: { code: 'INVALID_RESPONSE', response: data },
        });
      }

      if (!data.storyBlocks || !Array.isArray(data.storyBlocks)) {
        throw new Error('Invalid session response: missing storyBlocks array', {
          cause: { code: 'MISSING_STORY_BLOCKS', response: data },
        });
      }

      // Validate each story block
      for (const block of data.storyBlocks) {
        if (!block.title || !block.timeBoxes || !Array.isArray(block.timeBoxes)) {
          throw new Error('Invalid story block structure', {
            cause: { code: 'INVALID_BLOCK_STRUCTURE', block },
          });
        }
      }

      if (typeof data.totalDuration !== 'number' || data.totalDuration <= 0) {
        // If totalDuration is missing or invalid, calculate it from story blocks
        log.warn('Session response missing valid totalDuration, calculating from story blocks');

        const calculatedTotalDuration = data.storyBlocks.reduce(
          (sum: number, block: { totalDuration?: number }) => sum + (block.totalDuration || 0),
          0
        );

        if (calculatedTotalDuration <= 0) {
          throw new Error('Cannot calculate valid session duration from story blocks', {
            cause: { code: 'INVALID_DURATION', response: data },
          });
        }

        // Set the calculated duration
        data.totalDuration = calculatedTotalDuration;
        log.debug(`Set totalDuration to calculated value: ${calculatedTotalDuration} minutes`);
      }

      // Update session saving logic to use the new service
      try {
        const today = new Date(startTime).toLocaleDateString('en-CA');
        log.debug(`Saving session for date: ${today}`);

        // Ensure all required fields are present for a valid session
        const sessionToSave = {
          ...data,
          status: 'planned',
          totalDuration: data.totalDuration,
          lastUpdated: new Date().toISOString(),
          // These are required fields for StoredSession
          totalSessions: 1,
          startTime: startTime,
          endTime: new Date(
            new Date(startTime).getTime() + data.totalDuration * 60 * 1000
          ).toISOString(),
          // Add required StoryBlock fields if missing
          storyBlocks: data.storyBlocks.map(
            (
              block: {
                id?: string;
                timeBoxes?: Array<{ status?: string; tasks?: Array<{ status?: string }> }>;
              },
              index: number
            ) => ({
              ...block,
              id: block.id || `story-${index}-${Date.now()}`,
              progress: 0,
              timeBoxes: (block.timeBoxes || []).map((timeBox) => ({
                ...timeBox,
                status: timeBox.status || 'todo',
                // Ensure task fields are correctly structured
                tasks: (timeBox.tasks || []).map((task) => ({
                  ...task,
                  status: task.status || 'todo',
                })),
              })),
            })
          ),
        };

        // Save the session using the service
        await sessionStorage.saveSession(today, sessionToSave);
        log.info(`Session saved using SessionStorageService for date: ${today}`);

        // Verify the session was saved correctly
        const savedSession = await sessionStorage.getSession(today);
        if (!savedSession) {
          log.error('Failed to verify saved session - not found in session storage');
          throw new Error('Session was not properly saved to storage');
        } else {
          log.info(
            `Session successfully saved and verified with ${savedSession.storyBlocks?.length || 0} story blocks`
          );
        }

        // Session created successfully - now save tasks to queue
        // This happens AFTER session creation to ensure atomicity
        const tasksToCreate = currentStories.flatMap((story) =>
          story.tasks.map((task) => ({
            id: task.id,
            title: task.title,
            duration: task.duration,
            description: '',
            difficulty: task.difficulty || 'medium',
            taskCategory: task.taskCategory,
            projectType: task.projectType,
            isFrog: task.isFrog || false,
            storyId: story.title,
            priority: task.priority,
            tags: task.tags,
            dueDate: task.dueDate,
            // Task decomposition fields
            isDecomposed: task.isDecomposed,
            parentTaskId: task.parentTaskId,
            subtaskIds: task.subtaskIds,
          }))
        );

        // Save tasks to queue storage
        // Note: Decomposed parent tasks (containers) are filtered out by createTasksFromProcessing
        await QueueService.createTasksFromProcessing(tasksToCreate);
        log.info(
          `Created ${tasksToCreate.length} tasks in queue after successful session creation`
        );

        return data;
      } catch (error) {
        log.error('Failed to save session: ' + String(error));
        throw new Error('Failed to save session to storage');
      }
    } catch (error) {
      log.error(`Session creation attempt ${retryCount + 1} failed: ${String(error)}`);
      lastError = error;

      // Check if this is a parsing error that might benefit from retry
      const shouldRetry =
        error instanceof Error &&
        (error.message.includes('parse') || error.message.includes('JSON'));

      // Don't retry on the last attempt or if it's not a parsing error
      if (retryCount >= maxRetries - 1 || !shouldRetry) {
        log.error(`Maximum retry limit (${maxRetries}) reached or non-retryable error. Giving up.`);
        break;
      }

      // For parsing errors, we don't modify the stories, just retry
      if (!shouldRetry) {
        // Modify stories based on the error
        currentStories = modifyStoriesForRetry(
          currentStories,
          error instanceof Error ? error.cause || error : error
        );
      }

      retryCount++;

      // Wait a moment before retrying, longer for parsing errors
      await new Promise((resolve) => setTimeout(resolve, shouldRetry ? 2000 : 1000));
    }
  }

  // If we've exhausted all retries, throw the last error
  if (lastError) {
    if (lastError instanceof Error) {
      throw lastError;
    } else {
      throw new Error('Failed to create session after multiple attempts', { cause: lastError });
    }
  }

  throw new Error('Failed to create session due to unknown error');
};

export const brainDumpService = {
  processTasks,
  createSession,
} as const;
