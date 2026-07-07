/**
 * Session Form Constants - Design tokens and configuration
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { tempoDesign } from '../../theme/tempo-design';
import type { TimeBoxType } from '../../lib/types';
import type { BlockColorScheme, TimeboxTypeConfig, StatusConfig } from './session-form-types';

/**
 * Color palette for focus blocks - cycles through these colors
 */
export const FOCUS_BLOCK_COLORS: BlockColorScheme[] = [
  { accent: '#5E6AD2', bg: 'rgba(94, 106, 210, 0.08)', border: 'rgba(94, 106, 210, 0.2)' }, // Purple
  { accent: '#10B981', bg: 'rgba(16, 185, 129, 0.08)', border: 'rgba(16, 185, 129, 0.2)' }, // Green
  { accent: '#F59E0B', bg: 'rgba(245, 158, 11, 0.08)', border: 'rgba(245, 158, 11, 0.2)' }, // Amber
  { accent: '#3B82F6', bg: 'rgba(59, 130, 246, 0.08)', border: 'rgba(59, 130, 246, 0.2)' }, // Blue
  { accent: '#EC4899', bg: 'rgba(236, 72, 153, 0.08)', border: 'rgba(236, 72, 153, 0.2)' }, // Pink
];

/**
 * Timebox type configuration for display
 */
export const TIMEBOX_TYPE_CONFIG: Record<TimeBoxType, TimeboxTypeConfig> = {
  work: { color: '#5E6AD2', bg: 'rgba(94, 106, 210, 0.15)', label: 'Work' },
  'short-break': {
    color: '#F59E0B',
    bg: 'rgba(245, 158, 11, 0.15)',
    label: 'Short Break',
  },
  'long-break': {
    color: '#10B981',
    bg: 'rgba(16, 185, 129, 0.15)',
    label: 'Long Break',
  },
  debrief: { color: '#3B82F6', bg: 'rgba(59, 130, 246, 0.15)', label: 'Debrief' },
  transition: {
    color: '#8B5CF6',
    bg: 'rgba(139, 92, 246, 0.15)',
    label: 'Transition',
  },
  meeting: {
    color: '#EC4899',
    bg: 'rgba(236, 72, 153, 0.15)',
    label: 'Meeting',
  },
};

/**
 * Session status options for dropdown
 */
export const SESSION_STATUSES: StatusConfig[] = [
  { value: 'planned', label: 'Planned', color: tempoDesign.colors.mutedForeground },
  { value: 'in-progress', label: 'In Progress', color: tempoDesign.colors.amber[600] },
  { value: 'completed', label: 'Completed', color: tempoDesign.colors.frog },
  { value: 'archived', label: 'Archived', color: tempoDesign.colors.mutedForeground },
];

/**
 * Timebox type options for dropdown
 */
export const TIMEBOX_TYPE_OPTIONS = [
  { value: 'work', label: 'Work' },
  { value: 'short-break', label: 'Short Break' },
  { value: 'long-break', label: 'Long Break' },
  { value: 'debrief', label: 'Debrief' },
  { value: 'transition', label: 'Transition' },
  { value: 'meeting', label: 'Meeting' },
] as const;

/**
 * Default timebox duration in minutes
 */
export const DEFAULT_TIMEBOX_DURATION = 25;

/**
 * Undo toast timeout in milliseconds
 */
export const UNDO_TIMEOUT_MS = 10000;

/**
 * Success message display duration in milliseconds
 */
export const SUCCESS_CLOSE_DELAY_MS = 1000;
