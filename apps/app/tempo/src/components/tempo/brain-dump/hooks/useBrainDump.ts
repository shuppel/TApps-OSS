// /features/brain-dump/hooks/useBrainDump.ts
import { createSignal, createEffect, createMemo } from 'solid-js';
import { brainDumpService } from '../services/brain-dump-services';
import type { ProcessedStory, ProcessedTask, ProcessedEvent } from '../../lib/types';
import { TaskRolloverService } from '../../services/task-rollover.service';
import { QueueService } from '../../queue/services/queue.service';
import { LedgerService } from '../../ledger/services/ledger.service';
import type {
  ProcessedEventWithAttendees,
  ErrorDetails,
  UnresolvedMention,
  MentionMatchResult,
} from '../types';
import { logger } from '@shared/auth';
import { showNotification } from '@shared/auth';
import { formatLocalDate } from '../../lib/date-utils';
import {
  extractMentionMappings,
  convertRichMentionsToSimple,
} from '../../your-tempo/utils/extraction';
import { TempoOnboardingService } from '../../onboarding/tempo-onboarding.service';

const log = logger.create('BrainDump');

/**
 * Match attendee/mention names from extracted events to existing Ledger entries.
 * Searches ALL entry types (person, org, place, thing, event) - not just people.
 * Returns events with matched Ledger entry IDs for attendees.
 */
async function matchAttendeesToLedgerEntries(
  events: ProcessedEvent[]
): Promise<ProcessedEventWithAttendees[]> {
  try {
    // Get ALL non-archived entries from the Ledger (people, orgs, places, things, events)
    const allEntries = await LedgerService.getAllEntries();
    const activeEntries = allEntries.filter((e) => e.status !== 'archived');

    return events.map((event) => {
      const matchedIds: string[] = [];

      for (const attendeeName of event.attendees) {
        // Try to find a matching entry (case-insensitive partial match)
        const normalizedName = attendeeName.toLowerCase().trim();

        // Search across all entry types, prioritizing people
        // Priority order: person > org > place > thing > event
        const typeOrder = ['person', 'org', 'place', 'thing', 'event'] as const;
        let match: (typeof activeEntries)[number] | undefined;

        for (const entryType of typeOrder) {
          const entriesOfType = activeEntries.filter((e) => e.type === entryType);
          match = entriesOfType.find((entry) => {
            const entryName = entry.name.toLowerCase();
            // Match if the entry name contains the attendee name or vice versa
            return entryName.includes(normalizedName) || normalizedName.includes(entryName);
          });

          if (match) break; // Stop at first match (highest priority type)
        }

        if (match) {
          matchedIds.push(match.id);
          log.debug(
            `Matched attendee "${attendeeName}" to Ledger ${match.type} "${match.name}" (${match.id})`
          );
        } else {
          log.debug(`No Ledger match found for attendee "${attendeeName}"`);
        }
      }

      return {
        ...event,
        matchedAttendeeIds: matchedIds,
        attendeesConfirmed: false,
      };
    });
  } catch (error) {
    log.error('Failed to match attendees to Ledger entries:', error);
    // Return events without matches if lookup fails
    return events.map((event) => ({
      ...event,
      matchedAttendeeIds: [],
      attendeesConfirmed: false,
    }));
  }
}

/**
 * Match mention names from extracted tasks to existing Ledger entries.
 * Searches ALL entry types (person, org, place, thing, event).
 * Returns tasks with matched Ledger entry IDs and unresolved mentions for user resolution.
 */
async function matchTaskMentionsToLedgerEntries(
  tasks: ProcessedTask[]
): Promise<MentionMatchResult> {
  try {
    // Get ALL non-archived entries from the Ledger (people, orgs, places, things, events)
    const allEntries = await LedgerService.getAllEntries();
    const activeEntries = allEntries.filter((e) => e.status !== 'archived');

    const unresolvedMentions: UnresolvedMention[] = [];
    const tasksWithMatches: ProcessedTask[] = [];

    for (const task of tasks) {
      if (!task.mentions || task.mentions.length === 0) {
        tasksWithMatches.push(task);
        continue;
      }

      const matchedMentions: Array<{ entryId: string; entryName: string }> = [];

      for (const mention of task.mentions) {
        const normalizedName = mention.entryName.toLowerCase().trim();

        // Find ALL matches (not just the first one) for disambiguation
        const typeOrder = ['person', 'org', 'place', 'thing', 'event'] as const;
        type AllMatchType = 'person' | 'organization' | 'place' | 'thing' | 'event';
        const allMatches: Array<{ id: string; name: string; type: AllMatchType }> = [];

        for (const entryType of typeOrder) {
          const entriesOfType = activeEntries.filter((e) => e.type === entryType);
          const matches = entriesOfType.filter((entry) => {
            const entryName = entry.name.toLowerCase();
            // Match if the entry name contains the mention name or vice versa
            return entryName.includes(normalizedName) || normalizedName.includes(entryName);
          });

          for (const match of matches) {
            allMatches.push({
              id: match.id,
              name: match.name,
              type: entryType === 'org' ? 'organization' : entryType,
            });
          }
        }

        if (allMatches.length === 1) {
          // Single exact match - use it
          const match = allMatches[0];
          matchedMentions.push({
            entryId: match.id,
            entryName: match.name,
          });
          log.debug(
            `Matched mention "${mention.entryName}" to Ledger ${match.type} "${match.name}" (${match.id})`
          );
        } else if (allMatches.length > 1) {
          // Multiple matches - need user disambiguation
          // For now, use the first match but mark as unresolved
          const match = allMatches[0];
          matchedMentions.push({
            entryId: match.id,
            entryName: match.name,
          });

          unresolvedMentions.push({
            originalName: mention.entryName,
            taskTitle: task.title,
            suggestions: allMatches,
            hasExactMatch: false, // Multiple matches, need disambiguation
          });
          log.debug(
            `Ambiguous mention "${mention.entryName}" - ${allMatches.length} matches, need disambiguation`
          );
        } else {
          // No matches found - need user to create new entry
          matchedMentions.push({
            entryId: '', // No matched ID
            entryName: mention.entryName,
          });

          unresolvedMentions.push({
            originalName: mention.entryName,
            taskTitle: task.title,
            suggestions: [],
            hasExactMatch: false, // No matches
          });
          log.debug(`No Ledger match found for mention "${mention.entryName}"`);
        }
      }

      tasksWithMatches.push({
        ...task,
        mentions: matchedMentions,
      });
    }

    return {
      tasksWithMatches,
      unresolvedMentions,
    };
  } catch (error) {
    log.error('Failed to match task mentions to Ledger entries:', error);
    // Return tasks without matches if lookup fails
    return {
      tasksWithMatches: tasks,
      unresolvedMentions: [],
    };
  }
}

export interface UseBrainDumpOptions {
  onTasksProcessed?: (stories: ProcessedStory[]) => void;
  onEventsExtracted?: (events: ProcessedEvent[]) => void;
  onSessionCreated?: (sessionDate: string) => void;
}

export function useBrainDump(options?: UseBrainDumpOptions) {
  const [tasks, setTasks] = createSignal<string>('');
  const [processedStories, setProcessedStories] = createSignal<ProcessedStory[]>([]);
  const [processedEvents, setProcessedEvents] = createSignal<ProcessedEventWithAttendees[]>([]);
  const [editedDurations, setEditedDurations] = createSignal<Record<string, number>>({});
  const [retryCount, setRetryCount] = createSignal(0);
  const [shouldNotifyParent, setShouldNotifyParent] = createSignal(false);
  const [isInputLocked, setIsInputLocked] = createSignal(false);

  // Task processing state
  const [isProcessing, setIsProcessing] = createSignal(false);
  const [taskProcessingStep, setTaskProcessingStep] = createSignal<string>('');
  const [taskProcessingProgress, setTaskProcessingProgress] = createSignal(0);
  const [taskProcessingError, setTaskProcessingError] = createSignal<ErrorDetails | null>(null);

  // Session creation state
  const [isCreatingSession, setIsCreatingSession] = createSignal(false);
  const [sessionCreationStep, setSessionCreationStep] = createSignal<string>('');

  // Mention resolution state
  const [unresolvedMentions, setUnresolvedMentions] = createSignal<UnresolvedMention[]>([]);
  const [showMentionResolver, setShowMentionResolver] = createSignal(false);
  const [sessionCreationProgress, setSessionCreationProgress] = createSignal(0);
  const [sessionCreationError, setSessionCreationError] = createSignal<ErrorDetails | null>(null);

  // Create the rollover service once (no useMemo needed in Solid, just create it)
  const rolloverService = new TaskRolloverService();

  // Combined processing info - using createMemo for computed values
  const currentProcessingStep = createMemo(() =>
    isProcessing() ? taskProcessingStep() : isCreatingSession() ? sessionCreationStep() : ''
  );
  const currentProcessingProgress = createMemo(() =>
    isProcessing() ? taskProcessingProgress() : isCreatingSession() ? sessionCreationProgress() : 0
  );
  const currentError = createMemo(() => taskProcessingError() || sessionCreationError());

  // Effect to notify parent when stories are processed
  createEffect(() => {
    if (shouldNotifyParent() && processedStories().length > 0 && options?.onTasksProcessed) {
      options.onTasksProcessed(processedStories());
      setShouldNotifyParent(false);
    }
  });

  const processTasks = async (shouldRetry = false) => {
    if (shouldRetry) {
      setRetryCount((prev) => prev + 1);
    } else {
      setRetryCount(0);
    }

    setIsProcessing(true);
    setTaskProcessingStep('Analyzing tasks...');
    setTaskProcessingProgress(20);
    setTaskProcessingError(null);

    try {
      const rawText = tasks();

      // Extract pre-resolved mention mappings from @[Name](id) format
      // These are mentions the user explicitly selected from the autocomplete
      const preResolvedMentions = extractMentionMappings(rawText);
      if (preResolvedMentions.size > 0) {
        log.debug(`Found ${preResolvedMentions.size} pre-resolved mentions from autocomplete`);
      }

      // Convert rich mention syntax to simple format for AI
      // @[John Smith](abc123) becomes @John Smith
      const cleanedText = convertRichMentionsToSimple(rawText);

      const taskList = cleanedText.split('\n').filter((task) => task.trim());

      if (taskList.length === 0) {
        throw new Error('Please enter at least one task');
      }

      setTaskProcessingStep('Processing with AI...');
      setTaskProcessingProgress(40);

      const data = await brainDumpService.processTasks(taskList);

      setTaskProcessingStep('Organizing stories...');
      setTaskProcessingProgress(80);

      // Validate the response structure
      if (!data.stories || !Array.isArray(data.stories)) {
        log.error('Invalid response structure: ' + JSON.stringify(data));
        throw new Error('Invalid response format: missing stories array');
      }

      // Validate each story has the required fields
      const invalidStories = data.stories.filter((story: ProcessedStory) => {
        return !story.title || !story.tasks || !Array.isArray(story.tasks);
      });

      if (invalidStories.length > 0) {
        log.error('Invalid stories found: ' + JSON.stringify(invalidStories));
        throw new Error('Some stories are missing required fields');
      }

      // Apply pre-resolved mention IDs to tasks
      // This uses the mappings we extracted earlier from the user's autocomplete selections
      const storiesWithResolvedMentions = data.stories.map((story: ProcessedStory) => ({
        ...story,
        tasks: story.tasks.map((task) => {
          if (!task.mentions || task.mentions.length === 0) return task;

          // Look up each mention in our pre-resolved mappings
          const resolvedMentions = task.mentions.map((mention) => {
            const normalizedName = mention.entryName.toLowerCase().trim();
            const preResolvedId = preResolvedMentions.get(normalizedName);

            if (preResolvedId) {
              log.debug(
                `Using pre-resolved ID for mention "${mention.entryName}": ${preResolvedId}`
              );
              return {
                ...mention,
                entryId: preResolvedId,
              };
            }

            // No pre-resolved ID - will need fuzzy matching later
            return mention;
          });

          return { ...task, mentions: resolvedMentions };
        }),
      }));

      setProcessedStories(storiesWithResolvedMentions);
      setShouldNotifyParent(true);
      setIsInputLocked(true); // Lock input after successful processing

      // Initialize edited durations
      const initialDurations: Record<string, number> = {};
      data.stories.forEach((story: ProcessedStory) => {
        initialDurations[story.title] = story.estimatedDuration;
      });
      setEditedDurations(initialDurations);

      // Handle extracted events - cast to typed response
      const apiResponse = data as { stories: ProcessedStory[]; events?: ProcessedEvent[] };
      if (
        apiResponse.events &&
        Array.isArray(apiResponse.events) &&
        apiResponse.events.length > 0
      ) {
        log.info(`Extracted ${apiResponse.events.length} events from brain dump`);

        // Try to match attendees to existing Ledger entries
        const eventsWithMatches = await matchAttendeesToLedgerEntries(apiResponse.events);
        setProcessedEvents(eventsWithMatches);

        // Notify parent about events
        options?.onEventsExtracted?.(apiResponse.events);
      } else {
        setProcessedEvents([]);
      }

      setTaskProcessingProgress(100);
      setTaskProcessingStep('Complete!');

      // Track brain dump milestone for onboarding
      TempoOnboardingService.trackBrainDumpProcessed();

      // Build notification message
      const storyCount = data.stories.length;
      const typedData = data as { stories: ProcessedStory[]; events?: ProcessedEvent[] };
      const eventCount = typedData.events?.length || 0;
      let message = `Analyzed ${storyCount} work block${storyCount === 1 ? '' : 's'}`;
      if (eventCount > 0) {
        message += ` and ${eventCount} event${eventCount === 1 ? '' : 's'}`;
      }
      message += '. Review and create session when ready.';

      // Show success notification to user
      showNotification({
        type: 'success',
        message,
        duration: 4000,
      });
    } catch (error) {
      log.error('Failed to process tasks: ' + String(error));

      let errorMessage = error instanceof Error ? error.message : 'An unexpected error occurred';
      let errorCode = 'UNKNOWN_ERROR';
      let errorDetails = error;

      // Error handling logic
      if (error instanceof Error && typeof error.message === 'string') {
        try {
          if (error.message.includes('Details:')) {
            const [message, details] = error.message.split('\n\nDetails:');
            try {
              const parsedDetails = JSON.parse(details);
              errorDetails = parsedDetails;
              if (parsedDetails.response) {
                try {
                  const parsedResponse = JSON.parse(parsedDetails.response);
                  errorDetails = {
                    ...parsedDetails,
                    response: parsedResponse,
                  };
                } catch {
                  // Keep the original response if parsing fails
                }
              }
            } catch {
              errorDetails = details.trim();
            }
            errorMessage = message.trim();
          }
        } catch {
          errorDetails = error.message;
        }
      }

      // Determine user-friendly message and notification type based on error
      let userMessage = errorMessage;
      let notificationAction: { label: string; onClick: () => void } | undefined;

      if (
        errorMessage.includes('Authentication required') ||
        errorMessage.includes('Sign in required') ||
        errorMessage.includes('MISSING_AUTH')
      ) {
        errorCode = 'AUTH_REQUIRED';
        userMessage = 'Please sign in to use AI features';
        notificationAction = {
          label: 'Sign In',
          onClick: () => {
            // Trigger sign in flow - dispatch event that App.tsx can listen to
            window.dispatchEvent(new CustomEvent('taco:show-login'));
          },
        };
      } else if (
        errorMessage.includes('Subscription required') ||
        errorMessage.includes('SUBSCRIPTION_REQUIRED') ||
        errorMessage.includes('tempo_extras')
      ) {
        errorCode = 'SUBSCRIPTION_REQUIRED';
        userMessage = 'Tempo Extras subscription required to use AI features ($12/mo)';
        notificationAction = {
          label: 'Subscribe',
          onClick: () => {
            window.location.href = '/pricing#tempo-extras';
          },
        };
      } else if (
        errorMessage.includes('Session expired') ||
        errorMessage.includes('SESSION_EXPIRED')
      ) {
        errorCode = 'SESSION_EXPIRED';
        userMessage = 'Your session has expired. Please sign in again.';
        notificationAction = {
          label: 'Sign In',
          onClick: () => {
            window.dispatchEvent(new CustomEvent('taco:show-login'));
          },
        };
      } else if (errorMessage.includes('rate limit') || errorMessage.includes('429')) {
        errorCode = 'RATE_LIMITED';
        userMessage = 'Too many requests. Please wait a moment and try again.';
      }

      // Show toast notification to user
      showNotification({
        type: 'error',
        message: userMessage,
        duration: 8000,
        action: notificationAction,
      });

      setTaskProcessingError({
        message: errorMessage,
        code: errorCode,
        details: errorDetails,
      });
      setTaskProcessingStep('Error occurred');
      setTaskProcessingProgress(0);
    } finally {
      setTimeout(() => {
        setIsProcessing(false);
        setTaskProcessingProgress(0);
        setTaskProcessingStep('');
      }, 1000);
    }
  };

  const handleCreateSession = async () => {
    setIsCreatingSession(true);
    setSessionCreationError(null);
    setSessionCreationStep('Preparing session data...');
    setSessionCreationProgress(10);

    try {
      // Apply edited durations to stories while preserving all fields
      const currentStories = processedStories();
      const currentDurations = editedDurations();
      const updatedStories = currentStories.map((story) => ({
        ...story,
        estimatedDuration: currentDurations[story.title] || story.estimatedDuration,
        tasks: story.tasks.map((task) => ({ ...task })),
        projectType: story.projectType || 'Default Project',
        category: story.category || 'Development',
      }));

      // Pre-validation: Check if we have any stories with tasks
      if (
        updatedStories.length === 0 ||
        updatedStories.some((story) => !story.tasks || story.tasks.length === 0)
      ) {
        throw new Error('No valid tasks found for session creation');
      }

      // Log the stories being sent for debugging
      log.debug(`Stories for session creation: ${JSON.stringify(updatedStories, null, 2)}`);

      // Get current time and ensure it's valid
      const now = new Date();
      if (isNaN(now.getTime())) {
        throw new Error('Invalid current date/time');
      }

      const startTime = now.toISOString();
      setSessionCreationProgress(20);
      setSessionCreationStep('Creating session plan...');

      // Call service to create session
      const sessionPlan = await brainDumpService.createSession(updatedStories, startTime);

      setSessionCreationProgress(60);
      setSessionCreationStep('Processing session data...');

      // Validate session plan
      if (!sessionPlan || typeof sessionPlan !== 'object') {
        log.error('Invalid session plan: ' + JSON.stringify(sessionPlan));
        throw new Error('Failed to create a valid session plan');
      }

      // Check required properties
      if (!sessionPlan.storyBlocks || !Array.isArray(sessionPlan.storyBlocks)) {
        log.error('Session plan missing story blocks: ' + JSON.stringify(sessionPlan));
        throw new Error('Session plan missing required story blocks');
      }

      if (sessionPlan.storyBlocks.length === 0) {
        log.error('Session plan has empty story blocks array: ' + JSON.stringify(sessionPlan));
        throw new Error('Session plan contains no story blocks');
      }

      // Ensure we have a valid total duration
      const validTotalDuration = validateSessionDuration(sessionPlan);
      log.debug(`Validated session duration: ${validTotalDuration} minutes`);

      // Format today's date as YYYY-MM-DD for the session key (LOCAL time, never UTC)
      const today = formatLocalDate(now);

      // Calculate end time with duration validation
      const durationMs = Math.floor(validTotalDuration) * 60 * 1000;

      // Validate duration range (between 1 minute and 24 hours)
      if (durationMs <= 0) {
        log.error(`Invalid duration (too small): ${validTotalDuration}`);
        throw new Error(`Session duration is too short: ${validTotalDuration} minutes`);
      }

      if (durationMs > 24 * 60 * 60 * 1000) {
        log.error(`Invalid duration (too large): ${validTotalDuration}`);
        throw new Error(`Session duration exceeds maximum allowed: ${validTotalDuration} minutes`);
      }

      // Calculate end time
      const endTime = new Date(now.getTime() + durationMs);

      // Validate end time
      if (isNaN(endTime.getTime())) {
        log.error(
          `End time calculation failed: now=${now.toISOString()}, durationMs=${durationMs}, totalDuration=${validTotalDuration}`
        );
        throw new Error('Failed to calculate a valid end time');
      }

      setSessionCreationProgress(80);
      setSessionCreationStep('Saving session...');

      // Session is now saved by the brain dump service

      // Create Ledger events from extracted events
      const currentEvents = processedEvents();
      let eventsCreated = 0;
      if (currentEvents.length > 0) {
        setSessionCreationStep('Creating calendar events...');
        setSessionCreationProgress(90);

        for (const event of currentEvents) {
          try {
            // Build the event start datetime
            let startDate: string;
            if (event.time) {
              // Combine date and time
              startDate = `${event.date}T${event.time}:00`;
            } else {
              // Use start of day if no time specified
              startDate = `${event.date}T09:00:00`;
            }

            // Build recurrence config if recurring
            let recurrence: { frequency: 'daily' | 'weekly' | 'biweekly' | 'monthly' } | undefined;
            if (event.isRecurring && event.recurrenceHint) {
              recurrence = {
                frequency: event.recurrenceHint,
              };
            }

            // Build description with attendees
            let description = event.description || '';
            if (event.attendees.length > 0) {
              const attendeeList = event.attendees.join(', ');
              description = description
                ? `${description}\n\nAttendees: ${attendeeList}`
                : `Attendees: ${attendeeList}`;
            }
            if (event.originalText) {
              description = description
                ? `${description}\n\nFrom brain dump: "${event.originalText}"`
                : `From brain dump: "${event.originalText}"`;
            }

            // Create the Ledger entry
            await LedgerService.createEntry({
              type: 'event',
              name: event.title,
              description: description || undefined,
              status: 'active',
              eventMeta: {
                startDate,
                location: event.location,
                isVirtual: event.isVirtual,
                virtualLink: event.isVirtual ? event.location : undefined,
                durationMinutes: event.durationMinutes,
              },
              recurrence,
              tags: ['brain-dump'],
            });

            eventsCreated++;
            log.info(`Created Ledger event: ${event.title}`);

            // If we have matched attendees, create relations
            if (event.matchedAttendeeIds && event.matchedAttendeeIds.length > 0) {
              // Get the newly created event entry to link relations
              const allEntries = await LedgerService.getAllEntries();
              const createdEvent = allEntries.find(
                (e) => e.type === 'event' && e.name === event.title
              );

              if (createdEvent) {
                for (const attendeeId of event.matchedAttendeeIds) {
                  try {
                    await LedgerService.createRelation({
                      sourceId: createdEvent.id,
                      targetId: attendeeId,
                      sourceToTargetLabel: 'attended-by',
                      targetToSourceLabel: 'attends',
                      bidirectional: true,
                    });
                    log.debug(`Linked attendee ${attendeeId} to event ${createdEvent.id}`);
                  } catch (relError) {
                    log.error('Failed to create attendee relation:', relError);
                  }
                }
              }
            }
          } catch (eventError) {
            log.error(`Failed to create event "${event.title}":`, eventError);
            // Continue with other events even if one fails
          }
        }

        if (eventsCreated > 0) {
          log.info(`Created ${eventsCreated} calendar events from brain dump`);
        }
      }

      setSessionCreationProgress(100);
      setSessionCreationStep('Session created successfully!');

      // Clear the form
      setTasks('');
      setProcessedStories([]);
      setProcessedEvents([]);
      setEditedDurations({});
      setIsInputLocked(false);

      // After successful session creation, archive any previous active sessions
      try {
        const recentSession = await rolloverService.getMostRecentActiveSession();

        if (recentSession) {
          log.debug(`Archiving previous session: ${recentSession.date}`);
          await rolloverService.archiveSession(recentSession.date);
        }
      } catch (archiveError) {
        // Log but don't fail if archiving fails
        log.error('Error archiving previous session: ' + String(archiveError));
      }

      // Session created successfully - user can navigate via Sessions tab
      log.info(`Session created successfully for date: ${today}`);

      // Show success notification to user
      let successMessage = 'Session created!';
      if (eventsCreated > 0) {
        successMessage += ` ${eventsCreated} event${eventsCreated === 1 ? '' : 's'} added to Ledger.`;
      }
      successMessage += ' Redirecting to your session...';

      showNotification({
        type: 'success',
        message: successMessage,
        duration: 3000,
      });

      // Call the onSessionCreated callback with the session date
      options?.onSessionCreated?.(today);
    } catch (error) {
      log.error('Failed to create session: ' + String(error));

      // Detailed error handling
      let errorMessage = error instanceof Error ? error.message : 'Failed to create session';
      let errorCode = 'SESSION_ERROR';
      let errorDetails = error;

      // Try to extract more details if available
      if (error instanceof Error) {
        if (error.message.includes('Details:')) {
          try {
            const [message, details] = error.message.split('\n\nDetails:');
            errorMessage = message.trim();
            try {
              errorDetails = JSON.parse(details.trim());
            } catch {
              errorDetails = details.trim();
            }
          } catch {
            // If parsing fails, use the original error message
            errorDetails = error.message;
          }
        }

        // Check for specific error messages
        if (error.message.includes('work time') && error.message.includes('break')) {
          errorCode = 'EXCESSIVE_WORK_TIME';
          errorMessage =
            'Session contains too much consecutive work time without breaks. Try splitting large tasks or adding breaks.';
        } else if (error.message.includes('duration')) {
          errorCode = 'INVALID_DURATION';
          errorMessage = 'Invalid session duration. Please check your task durations.';
        }
      }

      // Show toast notification to user for session creation errors
      showNotification({
        type: 'error',
        message: errorMessage,
        duration: 8000,
      });

      setSessionCreationError({
        message: errorMessage,
        code: errorCode,
        details: errorDetails,
      });

      setSessionCreationProgress(0);
      setSessionCreationStep('Error creating session');
    } finally {
      setTimeout(() => {
        setIsCreatingSession(false);
        setSessionCreationProgress(0);
        setSessionCreationStep('');
      }, 1000);
    }
  };

  // Helper function to validate and extract session duration
  interface SessionPlanWithDuration extends Record<string, unknown> {
    totalDuration?: number;
    storyBlocks?: Array<{
      totalDuration?: number;
    }>;
    stories?: Array<{
      estimatedDuration?: number;
    }>;
  }

  function validateSessionDuration(sessionPlan: SessionPlanWithDuration): number {
    log.debug('Validating session duration for plan');

    // Check if totalDuration is directly available and valid
    if (typeof sessionPlan.totalDuration === 'number' && sessionPlan.totalDuration > 0) {
      log.debug(`Using provided totalDuration: ${sessionPlan.totalDuration}`);
      return sessionPlan.totalDuration;
    }

    log.warn('Session plan missing valid totalDuration, calculating from story blocks');

    // Calculate from story blocks if available
    if (Array.isArray(sessionPlan.storyBlocks) && sessionPlan.storyBlocks.length > 0) {
      const calculatedDuration = sessionPlan.storyBlocks.reduce(
        (sum: number, block) =>
          sum + (typeof block.totalDuration === 'number' ? block.totalDuration : 0),
        0
      );

      if (calculatedDuration > 0) {
        log.debug(`Calculated duration from blocks: ${calculatedDuration}`);

        // Update the session plan with the calculated value
        sessionPlan.totalDuration = calculatedDuration;

        return calculatedDuration;
      }
    }

    // If we can't calculate from blocks, try using the sum of story estimatedDurations
    if (Array.isArray(sessionPlan.stories) && sessionPlan.stories.length > 0) {
      const durationFromStories = sessionPlan.stories.reduce(
        (sum: number, story) =>
          sum + (typeof story.estimatedDuration === 'number' ? story.estimatedDuration : 0),
        0
      );

      if (durationFromStories > 0) {
        log.debug(`Calculated duration from stories: ${durationFromStories}`);

        // Update the session plan
        sessionPlan.totalDuration = durationFromStories;

        return durationFromStories;
      }
    }

    // Last resort: check if we have the original stories with durations
    const currentStories = processedStories();
    const currentDurations = editedDurations();
    if (currentStories.length > 0) {
      const originalDuration = currentStories.reduce(
        (sum, story) => sum + (currentDurations[story.title] || story.estimatedDuration || 0),
        0
      );

      if (originalDuration > 0) {
        log.debug(`Using original story durations as fallback: ${originalDuration}`);

        // Update the session plan
        sessionPlan.totalDuration = originalDuration;

        return originalDuration;
      }
    }

    // If all else fails, throw an error
    log.error('Could not determine valid session duration from any source');
    throw new Error('Unable to determine valid session duration');
  }

  const handleDurationChange = (storyTitle: string, newDuration: number) => {
    const currentStories = processedStories();
    const updatedStories = currentStories.map((story) => {
      if (story.title !== storyTitle) return story;

      const oldDuration = story.estimatedDuration;
      const scaleFactor = newDuration / oldDuration;

      // Scale task durations proportionally and round to nearest minute
      const updatedTasks = story.tasks.map((task) => ({
        ...task,
        duration: Math.max(1, Math.round(task.duration * scaleFactor)),
      }));

      // Calculate total after initial scaling
      let totalTaskDuration = updatedTasks.reduce((sum, task) => sum + task.duration, 0);

      // Distribute any remaining difference across tasks evenly
      if (totalTaskDuration !== newDuration) {
        const diff = newDuration - totalTaskDuration;
        const tasksToAdjust = [...updatedTasks]
          .sort((a, b) => b.duration - a.duration)
          .slice(0, Math.abs(diff));

        tasksToAdjust.forEach((task) => {
          const taskIndex = updatedTasks.findIndex((t) => t.title === task.title);
          if (taskIndex !== -1) {
            updatedTasks[taskIndex].duration += diff > 0 ? 1 : -1;
            totalTaskDuration += diff > 0 ? 1 : -1;
          }
        });

        // If we still have a difference, adjust the longest task
        if (totalTaskDuration !== newDuration) {
          const longestTask = updatedTasks.reduce(
            (max, task) => (task.duration > max.duration ? task : max),
            updatedTasks[0]
          );
          const taskIndex = updatedTasks.findIndex((t) => t.title === longestTask.title);
          updatedTasks[taskIndex].duration += newDuration - totalTaskDuration;
        }
      }

      return {
        ...story,
        estimatedDuration: newDuration,
        tasks: updatedTasks,
      };
    });

    setEditedDurations((prev) => ({ ...prev, [storyTitle]: newDuration }));
    setProcessedStories(updatedStories);
    setShouldNotifyParent(true);
  };

  const handleRetry = () => {
    setIsInputLocked(false); // Unlock input on retry
    setProcessedStories([]); // Clear processed stories
    setProcessedEvents([]); // Clear processed events
    setEditedDurations({}); // Reset durations
    setTaskProcessingError(null);
    setSessionCreationError(null);
  };

  // State for sending to queue
  const [isSendingToQueue, setIsSendingToQueue] = createSignal(false);

  const handleSendToQueue = async () => {
    const stories = processedStories();
    if (stories.length === 0) return;

    setIsSendingToQueue(true);

    try {
      const currentDurations = editedDurations();
      let totalTasksAdded = 0;

      // Extract all tasks from all stories and add to queue
      for (const story of stories) {
        const storyDuration = currentDurations[story.title] || story.estimatedDuration;
        const taskCount = story.tasks.length;

        // If story has multiple tasks, distribute duration proportionally
        // If single task, use story duration
        for (const task of story.tasks) {
          const taskDuration =
            taskCount === 1
              ? storyDuration
              : Math.round((task.duration / story.estimatedDuration) * storyDuration);

          // Use AI-extracted priority if available, otherwise infer from isFrog
          const taskPriority = task.priority || (task.isFrog ? 'high' : 'medium');

          // Combine story-level and task-level tags, deduplicate
          const combinedTags = new Set<string>();
          // Add story projectType as a tag if present
          if (story.projectType && story.projectType !== 'Default Project') {
            combinedTags.add(story.projectType.toLowerCase());
          }
          // Add story category as a tag if present
          if (story.category && story.category !== 'Development') {
            combinedTags.add(story.category.toLowerCase());
          }
          // Add task-level tags from AI extraction
          if (task.tags && Array.isArray(task.tags)) {
            task.tags.forEach((tag) => combinedTags.add(tag.toLowerCase()));
          }
          // Add task projectType as tag if different from story
          if (task.projectType && task.projectType !== story.projectType) {
            combinedTags.add(task.projectType.toLowerCase());
          }

          await QueueService.createTask({
            title: task.title,
            duration: taskDuration || task.duration || 25,
            priority: taskPriority,
            isFrog: task.isFrog || false,
            source: {
              type: 'brain-dump',
              extractedAt: new Date().toISOString(),
            },
            // Pass through AI-extracted fields
            difficulty: task.difficulty,
            taskCategory: task.taskCategory,
            projectType: task.projectType || story.projectType,
            tags: combinedTags.size > 0 ? Array.from(combinedTags) : undefined,
            dueDate: task.dueDate,
            // Pass through mentions (will be matched to Ledger entries below)
            mentions: task.mentions,
          });
          totalTasksAdded++;
        }
      }

      // After all tasks are created, match mentions to Ledger entries
      // Collect all tasks that have mentions
      const allTasksWithMentions = stories
        .flatMap((s) => s.tasks)
        .filter((t) => t.mentions && t.mentions.length > 0);

      if (allTasksWithMentions.length > 0) {
        // Separate tasks with pre-resolved mentions from those needing fuzzy matching
        const tasksNeedingMatch = allTasksWithMentions.filter((t) =>
          t.mentions?.some((m) => !m.entryId || m.entryId === '')
        );
        const tasksAlreadyResolved = allTasksWithMentions.filter((t) =>
          t.mentions?.every((m) => m.entryId && m.entryId !== '')
        );

        let allResolvedTasks = [...tasksAlreadyResolved];
        let allUnresolvedMentions: UnresolvedMention[] = [];

        // Only run fuzzy matching for tasks that need it
        if (tasksNeedingMatch.length > 0) {
          const { tasksWithMatches, unresolvedMentions } =
            await matchTaskMentionsToLedgerEntries(tasksNeedingMatch);
          allResolvedTasks = [...allResolvedTasks, ...tasksWithMatches];
          allUnresolvedMentions = unresolvedMentions;
          log.info(`Fuzzy-matched mentions for ${tasksWithMatches.length} tasks`);
        }

        if (tasksAlreadyResolved.length > 0) {
          log.info(
            `Skipped fuzzy matching for ${tasksAlreadyResolved.length} tasks with pre-resolved mentions`
          );
        }

        // Update each task with matched mentions
        for (const taskWithMentions of allResolvedTasks) {
          if (taskWithMentions.mentions && taskWithMentions.mentions.length > 0) {
            await QueueService.updateTaskMentions(
              taskWithMentions.title,
              taskWithMentions.mentions
            );
          }
        }

        log.info(`Processed mentions for ${allResolvedTasks.length} tasks`);

        // If there are unresolved mentions, trigger the resolution modal
        if (allUnresolvedMentions.length > 0) {
          setUnresolvedMentions(allUnresolvedMentions);
          setShowMentionResolver(true);
          log.info(
            `Found ${allUnresolvedMentions.length} unresolved mentions requiring user input`
          );
        }
      }

      // Clear the form
      setTasks('');
      setProcessedStories([]);
      setEditedDurations({});
      setIsInputLocked(false);

      log.info(`Sent ${totalTasksAdded} tasks to queue`);

      showNotification({
        type: 'success',
        message: `Added ${totalTasksAdded} task${totalTasksAdded === 1 ? '' : 's'} to The Queue`,
        duration: 4000,
      });
    } catch (error) {
      log.error('Failed to send tasks to queue:', error);

      showNotification({
        type: 'error',
        message: 'Failed to add tasks to queue. Please try again.',
        duration: 5000,
      });
    } finally {
      setIsSendingToQueue(false);
    }
  };

  /**
   * Update attendee mapping for a specific event.
   * Called when user selects/deselects Ledger entries for attendees.
   */
  const updateEventAttendees = (eventId: string, attendeeIds: string[]) => {
    setProcessedEvents((prev) =>
      prev.map((event) =>
        event.id === eventId
          ? { ...event, matchedAttendeeIds: attendeeIds, attendeesConfirmed: true }
          : event
      )
    );
  };

  /**
   * Remove an event from the processed events list.
   */
  const removeEvent = (eventId: string) => {
    setProcessedEvents((prev) => prev.filter((event) => event.id !== eventId));
  };

  /**
   * Update an event's properties (title, date, time, duration, location, etc.)
   */
  const updateEvent = (
    eventId: string,
    updates: Partial<{
      title: string;
      date: string;
      time: string;
      durationMinutes: number;
      location: string;
      isVirtual: boolean;
      description: string;
    }>
  ) => {
    setProcessedEvents((prev) =>
      prev.map((event) => (event.id === eventId ? { ...event, ...updates } : event))
    );
    log.debug(`Updated event ${eventId}:`, updates);
  };

  /**
   * Update a task within a story (title, duration, isFrog, etc.)
   */
  const updateTask = (
    storyTitle: string,
    taskIndex: number,
    updates: Partial<{
      title: string;
      duration: number;
      isFrog: boolean;
      description: string;
      mentions: Array<{ entryId: string; entryName: string }>;
    }>
  ) => {
    setProcessedStories((prev) =>
      prev.map((story) => {
        if (story.title !== storyTitle) return story;

        const updatedTasks = story.tasks.map((task, idx) =>
          idx === taskIndex ? { ...task, ...updates } : task
        );

        // Recalculate story duration if task duration changed
        let newEstimatedDuration = story.estimatedDuration;
        if (updates.duration !== undefined) {
          newEstimatedDuration = updatedTasks.reduce((sum, t) => sum + t.duration, 0);
          // Also update the editedDurations to keep them in sync
          setEditedDurations((prev) => ({
            ...prev,
            [storyTitle]: newEstimatedDuration,
          }));
        }

        return {
          ...story,
          tasks: updatedTasks,
          estimatedDuration: newEstimatedDuration,
        };
      })
    );
    setShouldNotifyParent(true);
    log.debug(`Updated task ${taskIndex} in story "${storyTitle}":`, updates);
  };

  /**
   * Remove a task from a story. If story becomes empty, remove the story too.
   */
  const removeTask = (storyTitle: string, taskIndex: number) => {
    setProcessedStories((prev) => {
      const updated = prev
        .map((story) => {
          if (story.title !== storyTitle) return story;

          const updatedTasks = story.tasks.filter((_, idx) => idx !== taskIndex);

          // If no tasks left, mark story for removal by returning null
          if (updatedTasks.length === 0) {
            log.debug(`Removing story "${storyTitle}" - no tasks remaining`);
            return null;
          }

          // Recalculate duration
          const newEstimatedDuration = updatedTasks.reduce((sum, t) => sum + t.duration, 0);
          setEditedDurations((prev) => ({
            ...prev,
            [storyTitle]: newEstimatedDuration,
          }));

          return {
            ...story,
            tasks: updatedTasks,
            estimatedDuration: newEstimatedDuration,
          };
        })
        .filter((story): story is ProcessedStory => story !== null);

      return updated;
    });
    setShouldNotifyParent(true);
    log.debug(`Removed task ${taskIndex} from story "${storyTitle}"`);
  };

  /**
   * Remove an entire story block.
   */
  const removeStory = (storyTitle: string) => {
    setProcessedStories((prev) => prev.filter((story) => story.title !== storyTitle));
    setEditedDurations((prev) => {
      const updated = { ...prev };
      delete updated[storyTitle];
      return updated;
    });
    setShouldNotifyParent(true);
    log.debug(`Removed story "${storyTitle}"`);
  };

  /**
   * Update a story's properties (title, projectType, category, tags, etc.)
   */
  const updateStory = (
    storyTitle: string,
    updates: Partial<{
      title: string;
      projectType: string;
      category: string;
      tags: string[];
    }>
  ) => {
    setProcessedStories((prev) =>
      prev.map((story) => {
        if (story.title !== storyTitle) return story;

        // Update the story with new values
        const updatedStory = {
          ...story,
          ...updates,
        };

        // If title changed, we need to update the editedDurations key
        const newTitle = updates.title;
        if (newTitle && newTitle !== storyTitle) {
          setEditedDurations((prev) => {
            const updated = { ...prev };
            // Transfer duration to new title key
            const currentDuration = prev[storyTitle];
            if (currentDuration !== undefined) {
              updated[newTitle] = currentDuration;
              delete updated[storyTitle];
            }
            return updated;
          });
        }

        return updatedStory;
      })
    );
    setShouldNotifyParent(true);
    log.debug(`Updated story "${storyTitle}":`, updates);
  };

  return {
    // State - return signals directly
    tasks,
    setTasks,
    processedStories,
    processedEvents,
    editedDurations,
    isInputLocked,
    retryCount,

    // Processing status - return signals directly
    isProcessing,
    isCreatingSession,
    isSendingToQueue,
    processingStep: currentProcessingStep,
    processingProgress: currentProcessingProgress,
    error: currentError,

    // Mention resolution state
    unresolvedMentions,
    setUnresolvedMentions,
    showMentionResolver,
    setShowMentionResolver,

    // Actions
    processTasks,
    handleCreateSession,
    handleSendToQueue,
    handleDurationChange,
    handleRetry,
    updateEventAttendees,
    removeEvent,
    updateEvent,
    updateTask,
    removeTask,
    removeStory,
    updateStory,
  };
}
