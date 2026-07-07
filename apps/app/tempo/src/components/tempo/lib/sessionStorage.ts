import type {
  SessionPlan,
  TimeBox,
  TimeBoxTask,
  StoryBlock,
  SessionStatus,
  TimeBoxType,
  BaseStatus,
  TimeBoxStatus,
} from './types';
import { logger } from '@shared/auth';
import { notifyDataChanged, getTacoSyncEngine } from '@shared/sync';

export interface StoredSession extends SessionPlan {
  totalSessions: number;
  startTime: string;
  endTime: string;
  status?: SessionStatus;
  lastUpdated?: string; // Add to track when session was last updated
  // Timer state persistence
  activeTimeBox?: { storyId: string; timeBoxIndex: number } | null;
  timeRemaining?: number | null;
  isTimerRunning?: boolean;
  lastTickAt?: number | null;
  // Timestamp-based timer fields for accurate cross-device sync
  timerStartedAt?: string | null;
  timerDurationSeconds?: number | null;
}

/** Read the entire sessions object from the unified sync engine */
function getEngineSessions(): Record<string, unknown> {
  const engine = getTacoSyncEngine();
  return (engine?.read('tempo.sessions') ?? {}) as Record<string, unknown>;
}

/** Write the entire sessions object back to the unified sync engine */
function setEngineSessions(sessions: Record<string, unknown>): void {
  getTacoSyncEngine()?.write('tempo.sessions', sessions);
}

export const sessionStorage = {
  /**
   * Save a session to the sync engine
   *
   * Preserves timer state fields (activeTimeBox, timeRemaining, isTimerRunning,
   * lastTickAt) from the existing stored session if the incoming data doesn't
   * include them. This prevents session-data-only saves from wiping active
   * timer state.
   */
  async saveSession(date: string, session: StoredSession): Promise<void> {
    try {
      // Read existing data to preserve timer fields that may not be in the incoming session
      let existingTimerState: {
        activeTimeBox?: { storyId: string; timeBoxIndex: number } | null;
        timeRemaining?: number | null;
        isTimerRunning?: boolean;
        lastTickAt?: number | null;
      } = {};

      try {
        const sessions = getEngineSessions();
        const existing = sessions[date];
        if (existing && typeof existing === 'object') {
          existingTimerState = {
            activeTimeBox: (existing as StoredSession).activeTimeBox ?? null,
            timeRemaining: (existing as StoredSession).timeRemaining ?? null,
            isTimerRunning: (existing as StoredSession).isTimerRunning ?? false,
            lastTickAt: (existing as StoredSession).lastTickAt ?? null,
          };
        }
      } catch {
        // Non-critical: if we can't read existing data, proceed without preserving
      }

      // Merge: existing timer state as base, incoming session overwrites
      const updatedSession = {
        ...existingTimerState,
        ...session,
        lastUpdated: new Date().toISOString(),
      };

      // Save to unified engine
      const sessions = getEngineSessions();
      sessions[date] = updatedSession;
      setEngineSessions(sessions);

      // Notify sync manager of data change (immediate - discrete session save)
      notifyDataChanged('tempo.sessions', true);
    } catch (error) {
      logger.storage.error('Failed to save session:', error);
    }
  },

  /**
   * Get a specific session from the sync engine
   */
  async getSession(date: string): Promise<StoredSession | null> {
    try {
      const sessions = getEngineSessions();
      const session = sessions[date];
      if (!session) return null;

      if (this.isValidSession(session)) {
        return this.normalizeSession(session as StoredSession);
      }
      return null;
    } catch (error) {
      logger.storage.error('Failed to get session:', error);
      return null;
    }
  },

  /**
   * Get all sessions from the sync engine
   */
  async getAllSessions(): Promise<Record<string, StoredSession>> {
    const result: Record<string, StoredSession> = {};

    try {
      const sessions = getEngineSessions();
      for (const [date, session] of Object.entries(sessions)) {
        if (this.isValidSession(session)) {
          result[date] = this.normalizeSession(session as StoredSession);
        }
      }
    } catch (error) {
      logger.storage.error('Failed to get all sessions:', error);
    }

    return result;
  },

  /**
   * Delete a session from the sync engine
   */
  async deleteSession(date: string): Promise<void> {
    try {
      const sessions = getEngineSessions();
      delete sessions[date];
      setEngineSessions(sessions);

      // Notify sync manager of data change (immediate - discrete delete)
      notifyDataChanged('tempo.sessions', true);
    } catch (error) {
      logger.storage.error('Failed to delete session:', error);
    }
  },

  /**
   * Clear all sessions from the sync engine
   */
  async clearAllSessions(): Promise<void> {
    try {
      // Clear from unified engine
      setEngineSessions({});

      // Notify sync manager of data change (immediate - discrete clear)
      notifyDataChanged('tempo.sessions', true);
    } catch (error) {
      logger.storage.error('Failed to clear sessions:', error);
    }
  },

  /**
   * Update the completion status of a specific timebox in a session
   */
  async updateTimeBoxStatus(
    date: string,
    storyId: string,
    timeBoxIndex: number,
    status: TimeBoxStatus
  ): Promise<boolean> {
    try {
      const sessionData = await this.getSession(date);
      if (!sessionData) return false;

      let updated = false;
      const updatedStoryBlocks = sessionData.storyBlocks.map((story: StoryBlock) => {
        if (story.id === storyId && story.timeBoxes[timeBoxIndex]) {
          updated = true;
          const updatedTimeBoxes = [...story.timeBoxes];

          // Update the timebox status
          updatedTimeBoxes[timeBoxIndex] = {
            ...updatedTimeBoxes[timeBoxIndex],
            status,
          };

          // If marking as completed, mark all tasks as completed
          if (status === 'completed' && updatedTimeBoxes[timeBoxIndex].tasks) {
            updatedTimeBoxes[timeBoxIndex].tasks = updatedTimeBoxes[timeBoxIndex].tasks.map(
              (task: TimeBoxTask) => ({
                ...task,
                status: 'completed' as BaseStatus,
              })
            );
          }

          // If marking as todo, mark all tasks as todo
          if (status === 'todo' && updatedTimeBoxes[timeBoxIndex].tasks) {
            updatedTimeBoxes[timeBoxIndex].tasks = updatedTimeBoxes[timeBoxIndex].tasks.map(
              (task: TimeBoxTask) => ({
                ...task,
                status: 'todo' as BaseStatus,
              })
            );
          }

          // Recalculate story progress based on completed work timeboxes
          const workBoxes = updatedTimeBoxes.filter((box: TimeBox) => box.type === 'work');
          const completedWorkBoxes = workBoxes.filter((box: TimeBox) => box.status === 'completed');
          const progress =
            workBoxes.length > 0
              ? Math.round((completedWorkBoxes.length / workBoxes.length) * 100)
              : 0;

          return {
            ...story,
            timeBoxes: updatedTimeBoxes,
            progress,
          };
        }
        return story;
      });

      if (updated) {
        // Recalculate session status based on all timeboxes
        const allWorkBoxes = updatedStoryBlocks.flatMap((story: StoryBlock) =>
          story.timeBoxes.filter((box: TimeBox) => box.type === 'work')
        );

        const allCompleted = allWorkBoxes.every((box: TimeBox) => box.status === 'completed');
        const anyInProgress = allWorkBoxes.some((box: TimeBox) => box.status === 'in-progress');
        const anyCompleted = allWorkBoxes.some((box: TimeBox) => box.status === 'completed');

        let sessionStatus = sessionData.status || 'planned';
        if (allCompleted) {
          sessionStatus = 'completed';
        } else if (anyInProgress || anyCompleted) {
          sessionStatus = 'in-progress';
        }

        const updatedSession: StoredSession = {
          ...sessionData,
          storyBlocks: updatedStoryBlocks,
          status: sessionStatus,
        };

        await this.saveSession(date, updatedSession);
        return updated;
      }

      return updated;
    } catch (error) {
      logger.storage.error('Failed to update time box status:', error);
      return false;
    }
  },

  /**
   * Update task status within a time box
   */
  async updateTaskStatus(
    date: string,
    storyId: string,
    timeBoxIndex: number,
    taskIndex: number,
    status: 'todo' | 'completed'
  ): Promise<boolean> {
    const session = await this.getSession(date);
    if (!session) return false;

    let updated = false;
    const updatedStoryBlocks = session.storyBlocks.map((story: StoryBlock) => {
      if (story.id === storyId && story.timeBoxes[timeBoxIndex]) {
        const timeBox = story.timeBoxes[timeBoxIndex];
        if (timeBox.tasks && timeBox.tasks[taskIndex]) {
          updated = true;
          const updatedTasks = [...timeBox.tasks];
          updatedTasks[taskIndex] = {
            ...updatedTasks[taskIndex],
            status,
          };

          // Update timebox status based on tasks
          const allTasksCompleted = updatedTasks.every(
            (task: TimeBoxTask) => task.status === 'completed'
          );
          const anyTaskCompleted = updatedTasks.some(
            (task: TimeBoxTask) => task.status === 'completed'
          );
          const timeBoxStatus: BaseStatus = allTasksCompleted
            ? 'completed'
            : anyTaskCompleted
              ? 'in-progress'
              : 'todo';

          const updatedTimeBoxes = [...story.timeBoxes];
          updatedTimeBoxes[timeBoxIndex] = {
            ...timeBox,
            tasks: updatedTasks,
            status: timeBoxStatus,
          };

          // Recalculate story progress based on completed work timeboxes
          const workBoxes = updatedTimeBoxes.filter((box: TimeBox) => box.type === 'work');
          const completedWorkBoxes = workBoxes.filter((box: TimeBox) => box.status === 'completed');
          const progress =
            workBoxes.length > 0
              ? Math.round((completedWorkBoxes.length / workBoxes.length) * 100)
              : 0;

          return {
            ...story,
            timeBoxes: updatedTimeBoxes,
            progress,
          };
        }
      }
      return story;
    });

    if (updated) {
      // Recalculate session status based on all timeboxes
      const allWorkBoxes = updatedStoryBlocks.flatMap((story: StoryBlock) =>
        story.timeBoxes.filter((box: TimeBox) => box.type === 'work')
      );

      const allCompleted = allWorkBoxes.every((box: TimeBox) => box.status === 'completed');
      const anyInProgress = allWorkBoxes.some((box: TimeBox) => box.status === 'in-progress');
      const anyCompleted = allWorkBoxes.some((box: TimeBox) => box.status === 'completed');

      let sessionStatus: SessionStatus = session.status || 'planned';
      if (allCompleted) {
        sessionStatus = 'completed';
      } else if (anyInProgress || anyCompleted) {
        sessionStatus = 'in-progress';
      }

      const updatedSession: StoredSession = {
        ...session,
        storyBlocks: updatedStoryBlocks,
        status: sessionStatus,
      };

      await this.saveSession(date, updatedSession);
    }

    return updated;
  },

  /**
   * Calculate and update progress for all stories in a session
   */
  async updateSessionProgress(date: string): Promise<boolean> {
    const session = await this.getSession(date);
    if (!session) return false;

    const updatedStoryBlocks = session.storyBlocks.map((story: StoryBlock) => {
      const totalWorkBoxes = story.timeBoxes.filter((box: TimeBox) => box.type === 'work').length;
      const completedWorkBoxes = story.timeBoxes.filter(
        (box: TimeBox) => box.type === 'work' && box.status === 'completed'
      ).length;
      const progress =
        totalWorkBoxes > 0 ? Math.round((completedWorkBoxes / totalWorkBoxes) * 100) : 0;

      return {
        ...story,
        progress,
      };
    });

    // Update session status if needed
    let sessionStatus: SessionStatus = session.status || 'planned';

    // Check if all time boxes are completed
    const allCompleted = updatedStoryBlocks.every((story: StoryBlock) =>
      story.timeBoxes
        .filter((box: TimeBox) => box.type === 'work')
        .every((box: TimeBox) => box.status === 'completed')
    );

    // Check if any time box is in progress
    const anyInProgress = updatedStoryBlocks.some((story: StoryBlock) =>
      story.timeBoxes.some((box: TimeBox) => box.status === 'in-progress')
    );

    if (allCompleted) {
      sessionStatus = 'completed';
    } else if (anyInProgress) {
      sessionStatus = 'in-progress';
    }

    const updatedSession: StoredSession = {
      ...session,
      storyBlocks: updatedStoryBlocks,
      status: sessionStatus,
    };

    await this.saveSession(date, updatedSession);
    return true;
  },

  /**
   * Validate session data structure
   */
  isValidSession(data: unknown): data is StoredSession {
    // Check if data exists and is an object
    if (!data || typeof data !== 'object') {
      logger.storage.error('Invalid session: data is not an object', data);
      return false;
    }

    // Cast to mutable type for field initialization
    const sessionData = data as Record<string, unknown>;

    // Special case: If this is a timer-only state object without full session data
    if (
      sessionData.activeTimeBox !== undefined &&
      sessionData.timeRemaining !== undefined &&
      sessionData.isTimerRunning !== undefined
    ) {
      if (!sessionData.storyBlocks) {
        // This is just timer state without the full session, which is valid for our timer persistence use case
        sessionData.storyBlocks = [];
        sessionData.totalSessions = sessionData.totalSessions || 1;
        sessionData.startTime = sessionData.startTime || new Date().toISOString();
        sessionData.endTime = sessionData.endTime || new Date().toISOString();
        return true;
      }
    }

    // Check for minimal required properties
    if (!Array.isArray(sessionData.storyBlocks)) {
      logger.storage.error('Invalid session: storyBlocks is not an array', data);
      return false;
    }

    // Set defaults for other properties if they're missing
    // This makes validation more fault-tolerant
    if (typeof sessionData.totalSessions !== 'number') {
      logger.storage.warn('Session missing totalSessions, using default', data);
      sessionData.totalSessions = 1;
    }

    if (typeof sessionData.startTime !== 'string') {
      logger.storage.warn('Session missing startTime, using default', data);
      sessionData.startTime = new Date().toISOString();
    }

    if (typeof sessionData.endTime !== 'string') {
      logger.storage.warn('Session missing endTime, using default', data);
      sessionData.endTime = new Date().toISOString();
    }

    return true;
  },

  /**
   * Get timer state for a session
   */
  async getTimerState(date: string): Promise<{
    activeTimeBox: { storyId: string; timeBoxIndex: number } | null;
    timeRemaining: number | null;
    isTimerRunning: boolean;
    lastTickAt: number | null;
  } | null> {
    try {
      // First try to get the session
      const session = await this.getSession(date);

      if (session && session.activeTimeBox !== undefined) {
        // Session exists with timer state
        return {
          activeTimeBox: session.activeTimeBox,
          timeRemaining: session.timeRemaining || null,
          isTimerRunning: session.isTimerRunning || false,
          lastTickAt: session.lastTickAt || null,
        };
      }

      return null;
    } catch (error) {
      logger.storage.error('Failed to get timer state:', error);
      return null;
    }
  },

  /**
   * Save timer state for a session
   *
   * IMPORTANT: This uses synchronous sync-engine read/write to avoid race
   * conditions with other async session saves (like SessionLifecycle auto-fix).
   * Timer state must be persisted atomically to survive component unmount.
   */
  saveTimerState(
    date: string,
    activeTimeBox: { storyId: string; timeBoxIndex: number } | null,
    timeRemaining: number | null,
    isTimerRunning: boolean,
    lastTickAt?: number | null
  ): boolean {
    try {
      const sessions = getEngineSessions();
      const existing = sessions[date];
      const now = Date.now();

      if (existing && typeof existing === 'object') {
        const updated = {
          ...existing,
          activeTimeBox,
          timeRemaining,
          isTimerRunning,
          lastTickAt: lastTickAt ?? (isTimerRunning ? now : null),
          // Timestamp-based timer fields for accurate cross-device sync
          timerStartedAt: isTimerRunning
            ? (existing as StoredSession).timerStartedAt || new Date().toISOString()
            : null,
          timerDurationSeconds: isTimerRunning
            ? (existing as StoredSession).timerDurationSeconds || timeRemaining
            : null,
          lastUpdated: new Date().toISOString(),
        };
        sessions[date] = updated;
        setEngineSessions(sessions);
      } else {
        // No session exists - save timer state as a minimal session entry
        sessions[date] = {
          activeTimeBox,
          timeRemaining,
          isTimerRunning,
          lastTickAt: lastTickAt ?? (isTimerRunning ? now : null),
          timerStartedAt: isTimerRunning ? new Date().toISOString() : null,
          timerDurationSeconds: isTimerRunning ? timeRemaining : null,
          lastUpdated: new Date().toISOString(),
        };
        setEngineSessions(sessions);
      }

      // Notify sync manager so timer state pushes to server for cross-device sync.
      // Use immediate push for significant state changes (start/stop/complete),
      // but skip pushing every 1-second tick to avoid flooding.
      // We detect "significant" by checking if the running state changed.
      const wasRunning =
        existing && typeof existing === 'object'
          ? (existing as StoredSession).isTimerRunning || false
          : false;
      const stateChanged = wasRunning !== isTimerRunning || activeTimeBox === null;
      if (stateChanged) {
        notifyDataChanged('tempo.sessions', true);
      }

      return true;
    } catch (error) {
      logger.storage.error('Failed to save timer state:', error);
      return false;
    }
  },

  /**
   * Normalize session data to ensure consistent structure
   */
  normalizeSession(session: StoredSession): StoredSession {
    // Ensure storyBlocks exists and is an array
    const storyBlocks = Array.isArray(session.storyBlocks) ? session.storyBlocks : [];

    // Helper function to validate TimeBoxType
    const validateTimeBoxType = (type?: string): TimeBoxType => {
      const validTypes: TimeBoxType[] = [
        'work',
        'short-break',
        'long-break',
        'debrief',
        'transition',
        'meeting',
      ];
      return type && validTypes.includes(type as TimeBoxType) ? (type as TimeBoxType) : 'work';
    };

    // Helper function to validate BaseStatus
    const validateBaseStatus = (status?: string): BaseStatus => {
      const validStatuses: BaseStatus[] = ['todo', 'completed', 'in-progress'];
      return status && validStatuses.includes(status as BaseStatus)
        ? (status as BaseStatus)
        : 'todo';
    };

    // Ensure all story blocks have a progress property
    const normalizedStoryBlocks = storyBlocks.map((block) => {
      // Ensure block is an object
      if (!block || typeof block !== 'object') {
        logger.storage.warn('Invalid story block, replacing with empty block', block);
        return {
          id: `story-${Math.random().toString(36).substring(2, 9)}`,
          title: 'Unnamed Story',
          progress: 0,
          timeBoxes: [],
          taskIds: [],
          totalDuration: 0,
        };
      }

      // Ensure timeBoxes is an array
      const timeBoxes = Array.isArray(block.timeBoxes) ? block.timeBoxes : [];

      // Ensure all timeBoxes have required properties
      const normalizedTimeBoxes = timeBoxes.map((box) => {
        if (!box || typeof box !== 'object') {
          return {
            type: 'work' as TimeBoxType,
            duration: 0,
            status: 'todo' as BaseStatus,
            tasks: [],
          };
        }

        return {
          ...box,
          type: validateTimeBoxType(box.type),
          duration: typeof box.duration === 'number' ? box.duration : 0,
          status: validateBaseStatus(box.status),
          tasks: Array.isArray(box.tasks)
            ? box.tasks.map((task) => ({
                ...task,
                title: task.title || 'Unnamed Task',
                status: validateBaseStatus(task.status),
                duration: typeof task.duration === 'number' ? task.duration : 0,
              }))
            : [],
        };
      });

      // Calculate progress if not present
      let progress = block.progress;
      if (progress === undefined || progress === null) {
        const totalWorkBoxes = normalizedTimeBoxes.filter((box) => box.type === 'work').length;
        const completedWorkBoxes = normalizedTimeBoxes.filter(
          (box) => box.type === 'work' && box.status === 'completed'
        ).length;
        progress = totalWorkBoxes > 0 ? Math.round((completedWorkBoxes / totalWorkBoxes) * 100) : 0;
      }

      // Calculate total duration if not present
      const totalDuration =
        block.totalDuration !== undefined
          ? block.totalDuration
          : normalizedTimeBoxes.reduce((sum, box) => sum + (box.duration || 0), 0);

      return {
        id: block.id || `story-${Math.random().toString(36).substring(2, 9)}`,
        title: block.title || 'Unnamed Story',
        timeBoxes: normalizedTimeBoxes,
        progress,
        taskIds: Array.isArray(block.taskIds) ? block.taskIds : [],
        totalDuration,
      };
    });

    return {
      ...session,
      storyBlocks: normalizedStoryBlocks,
      status: session.status || 'planned',
      totalSessions: typeof session.totalSessions === 'number' ? session.totalSessions : 1,
      startTime: session.startTime || new Date().toISOString(),
      endTime: session.endTime || new Date().toISOString(),
      lastUpdated: session.lastUpdated || session.startTime || new Date().toISOString(),
      // Initialize timer state properties if not present
      activeTimeBox: session.activeTimeBox || null,
      timeRemaining: session.timeRemaining || null,
      isTimerRunning: session.isTimerRunning || false,
      lastTickAt: session.lastTickAt || null,
    };
  },
};
