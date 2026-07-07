/**
 * Session Form Types - Shared types for session create/edit modals
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import type { TimeBoxType, SessionStatus } from '../../lib/types';

/**
 * Form representation of a timebox (internal form state)
 */
export interface FormTimebox {
  id: string;
  type: TimeBoxType;
  duration: number;
  status?: 'todo' | 'completed' | 'in-progress' | 'cancelled' | 'deferred';
  actualDuration?: number;
  tasks: string[]; // Task descriptions within this timebox
}

/**
 * Form representation of a focus block (internal form state)
 */
export interface FormFocusBlock {
  id: string;
  title: string;
  totalDuration: number;
  timeboxes: FormTimebox[];
  progress: number;
  hasProgress: boolean;
  sourceTaskId?: string; // Track source queue task for scheduling
}

/**
 * Store wrapper for SolidJS createStore reactivity
 */
export interface FocusBlocksStore {
  blocks: FormFocusBlock[];
}

/**
 * Modal mode - determines which features are shown
 */
export type SessionFormMode = 'create' | 'edit';

/**
 * Props for the unified SessionFormModal
 */
export interface SessionFormModalProps {
  isOpen: boolean;
  mode: SessionFormMode;
  /** Required for edit mode - the session being edited */
  session?: import('../../lib/types').Session | null;
  /** Initial date for create mode */
  initialDate?: string;
  onClose: () => void;
  onSessionCreated?: (session: import('../../lib/types').Session) => void;
  onSessionUpdated?: (session: import('../../lib/types').Session) => void;
}

/**
 * Undo state for tracking reversible actions
 */
export interface UndoState {
  previousBlocks: FormFocusBlock[];
  addedTaskIds: string[];
  timeoutId?: ReturnType<typeof setTimeout>;
}

/**
 * Confirmation modal state
 */
export interface ConfirmationModalState {
  isOpen: boolean;
  title: string;
  message: string;
  onConfirm: () => void;
  confirmLabel?: string;
  variant?: 'destructive' | 'warning';
}

/**
 * Status configuration for display
 */
export interface StatusConfig {
  value: SessionStatus;
  label: string;
  color: string;
}

/**
 * Focus block color scheme
 */
export interface BlockColorScheme {
  accent: string;
  bg: string;
  border: string;
}

/**
 * Timebox type display configuration
 */
export interface TimeboxTypeConfig {
  color: string;
  bg: string;
  label: string;
}
