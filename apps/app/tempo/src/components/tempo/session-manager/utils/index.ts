/**
 * Session Manager Utils - Barrel exports
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

// Types
export type {
  FormTimebox,
  FormFocusBlock,
  FocusBlocksStore,
  SessionFormMode,
  SessionFormModalProps,
  UndoState,
  ConfirmationModalState,
  StatusConfig,
  BlockColorScheme,
  TimeboxTypeConfig,
} from './session-form-types';

// Constants
export {
  FOCUS_BLOCK_COLORS,
  TIMEBOX_TYPE_CONFIG,
  SESSION_STATUSES,
  TIMEBOX_TYPE_OPTIONS,
  DEFAULT_TIMEBOX_DURATION,
  UNDO_TIMEOUT_MS,
  SUCCESS_CLOSE_DELAY_MS,
} from './session-form-constants';

// Helpers
export {
  generateId,
  formatSessionDate,
  formatDateForInput,
  formatDuration,
  getBlockColor,
  calculateTotalDuration,
  calculateBlockDuration,
  createEmptyTimebox,
  createEmptyFocusBlock,
  sessionToFormState,
  formStateToStoryBlocks,
  hasFormChanged,
  validateSessionForm,
  cloneFocusBlocks,
} from './session-form-helpers';
