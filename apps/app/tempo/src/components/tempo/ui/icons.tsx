/**
 * Tempo Custom SVG Icons
 *
 * A centralized library of custom SVG icons for the Tempo app.
 * These icons are designed to be lightweight, print-safe, and consistent
 * with the Tempo design system. They replace emoji usage throughout the app.
 *
 * Usage:
 *   import { TempoIcons, FrogIcon, TargetIcon } from './icons';
 *
 *   // As component
 *   <FrogIcon size={16} color="#4CAF50" />
 *
 *   // From object
 *   <TempoIcons.frog size={16} color="#4CAF50" />
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Component, JSX } from 'solid-js';

// ============================================================================
// TYPES
// ============================================================================

export interface IconProps {
  /** Icon size in pixels (default: 16) */
  size?: number;
  /** Icon color (default: currentColor) */
  color?: string;
  /** Additional inline styles */
  style?: JSX.CSSProperties;
  /** CSS class name */
  class?: string;
  /** Accessibility label */
  'aria-label'?: string;
}

// ============================================================================
// ICON COMPONENTS
// ============================================================================

/**
 * Frog Icon - Used for "Eat the Frog" important tasks
 * A stylized frog face representing priority/important tasks
 */
export const FrogIcon: Component<IconProps> = (props) => {
  const size = () => props.size || 16;
  const color = () => props.color || 'currentColor';

  return (
    <svg
      width={size()}
      height={size()}
      viewBox="0 0 24 24"
      fill="none"
      class={props.class}
      style={{ 'flex-shrink': 0, ...props.style }}
      aria-label={props['aria-label'] || 'Frog'}
      role="img"
    >
      {/* Frog body/head */}
      <ellipse cx="12" cy="14" rx="9" ry="7" fill={color()} opacity="0.2" />
      <ellipse cx="12" cy="14" rx="9" ry="7" stroke={color()} stroke-width="1.5" fill="none" />

      {/* Left eye */}
      <circle cx="7" cy="9" r="3.5" fill={color()} opacity="0.2" />
      <circle cx="7" cy="9" r="3.5" stroke={color()} stroke-width="1.5" fill="none" />
      <circle cx="7.5" cy="8.5" r="1.5" fill={color()} />

      {/* Right eye */}
      <circle cx="17" cy="9" r="3.5" fill={color()} opacity="0.2" />
      <circle cx="17" cy="9" r="3.5" stroke={color()} stroke-width="1.5" fill="none" />
      <circle cx="16.5" cy="8.5" r="1.5" fill={color()} />

      {/* Smile */}
      <path
        d="M8 16c1.5 1.5 4.5 1.5 8 0"
        stroke={color()}
        stroke-width="1.5"
        stroke-linecap="round"
        fill="none"
      />
    </svg>
  );
};

/**
 * Target Icon - Used for goals and focus tasks
 * Concentric circles with center dot
 */
export const TargetIcon: Component<IconProps> = (props) => {
  const size = () => props.size || 16;
  const color = () => props.color || 'currentColor';

  return (
    <svg
      width={size()}
      height={size()}
      viewBox="0 0 24 24"
      fill="none"
      class={props.class}
      style={{ 'flex-shrink': 0, ...props.style }}
      aria-label={props['aria-label'] || 'Target'}
      role="img"
    >
      <circle cx="12" cy="12" r="10" stroke={color()} stroke-width="2" />
      <circle cx="12" cy="12" r="6" stroke={color()} stroke-width="2" />
      <circle cx="12" cy="12" r="2" fill={color()} />
    </svg>
  );
};

/**
 * Celebration Icon - Used for completion/success states
 * Confetti/party popper style
 */
export const CelebrationIcon: Component<IconProps> = (props) => {
  const size = () => props.size || 16;
  const color = () => props.color || 'currentColor';

  return (
    <svg
      width={size()}
      height={size()}
      viewBox="0 0 24 24"
      fill="none"
      class={props.class}
      style={{ 'flex-shrink': 0, ...props.style }}
      aria-label={props['aria-label'] || 'Celebration'}
      role="img"
    >
      {/* Party popper cone */}
      <path
        d="M5.5 21L3 12l9 2.5L5.5 21z"
        fill={color()}
        opacity="0.2"
        stroke={color()}
        stroke-width="1.5"
        stroke-linejoin="round"
      />

      {/* Confetti pieces */}
      <circle cx="10" cy="6" r="1.5" fill={color()} />
      <circle cx="16" cy="10" r="1.5" fill={color()} />
      <circle cx="14" cy="4" r="1" fill={color()} />
      <circle cx="19" cy="7" r="1" fill={color()} />

      {/* Streamers */}
      <path
        d="M12 9l2-4M15 11l4-3M13 13l5 1"
        stroke={color()}
        stroke-width="1.5"
        stroke-linecap="round"
      />

      {/* Star burst */}
      <path d="M18 14l1 2-2-1 1 2-1-2-2 1 2-1-2-1 2 1z" fill={color()} />
    </svg>
  );
};

/**
 * Notepad Icon - Used for debrief/notes
 * Spiral notepad with lines
 */
export const NotepadIcon: Component<IconProps> = (props) => {
  const size = () => props.size || 16;
  const color = () => props.color || 'currentColor';

  return (
    <svg
      width={size()}
      height={size()}
      viewBox="0 0 24 24"
      fill="none"
      class={props.class}
      style={{ 'flex-shrink': 0, ...props.style }}
      aria-label={props['aria-label'] || 'Notepad'}
      role="img"
    >
      {/* Paper */}
      <rect
        x="5"
        y="3"
        width="14"
        height="18"
        rx="2"
        stroke={color()}
        stroke-width="1.5"
        fill="none"
      />

      {/* Spiral binding holes */}
      <circle cx="8" cy="6" r="1" fill={color()} />
      <circle cx="8" cy="10" r="1" fill={color()} />
      <circle cx="8" cy="14" r="1" fill={color()} />
      <circle cx="8" cy="18" r="1" fill={color()} />

      {/* Lines */}
      <path
        d="M11 8h5M11 12h5M11 16h3"
        stroke={color()}
        stroke-width="1.5"
        stroke-linecap="round"
      />
    </svg>
  );
};

/**
 * Pause Icon - Used for breaks
 * Two vertical bars
 */
export const PauseIcon: Component<IconProps> = (props) => {
  const size = () => props.size || 16;
  const color = () => props.color || 'currentColor';

  return (
    <svg
      width={size()}
      height={size()}
      viewBox="0 0 24 24"
      fill="none"
      class={props.class}
      style={{ 'flex-shrink': 0, ...props.style }}
      aria-label={props['aria-label'] || 'Pause'}
      role="img"
    >
      <rect x="6" y="4" width="4" height="16" rx="1" fill={color()} />
      <rect x="14" y="4" width="4" height="16" rx="1" fill={color()} />
    </svg>
  );
};

/**
 * Chart Icon - Used for analytics/summary
 * Line chart going up
 */
export const ChartIcon: Component<IconProps> = (props) => {
  const size = () => props.size || 16;
  const color = () => props.color || 'currentColor';

  return (
    <svg
      width={size()}
      height={size()}
      viewBox="0 0 24 24"
      fill="none"
      class={props.class}
      style={{ 'flex-shrink': 0, ...props.style }}
      aria-label={props['aria-label'] || 'Chart'}
      role="img"
    >
      <path
        d="M3 3v18h18"
        stroke={color()}
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
      />
      <path
        d="M7 16l4-4 4 4 6-6"
        stroke={color()}
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
      />
    </svg>
  );
};

/**
 * Checkmark Icon - Used for completed items
 * Simple checkmark
 */
export const CheckIcon: Component<IconProps> = (props) => {
  const size = () => props.size || 16;
  const color = () => props.color || 'currentColor';

  return (
    <svg
      width={size()}
      height={size()}
      viewBox="0 0 24 24"
      fill="none"
      class={props.class}
      style={{ 'flex-shrink': 0, ...props.style }}
      aria-label={props['aria-label'] || 'Check'}
      role="img"
    >
      <path
        d="M5 12l5 5L20 7"
        stroke={color()}
        stroke-width="2.5"
        stroke-linecap="round"
        stroke-linejoin="round"
      />
    </svg>
  );
};

/**
 * Checklist Icon - Used for task lists
 * Checkbox with checkmark and lines
 */
export const ChecklistIcon: Component<IconProps> = (props) => {
  const size = () => props.size || 16;
  const color = () => props.color || 'currentColor';

  return (
    <svg
      width={size()}
      height={size()}
      viewBox="0 0 24 24"
      fill="none"
      class={props.class}
      style={{ 'flex-shrink': 0, ...props.style }}
      aria-label={props['aria-label'] || 'Checklist'}
      role="img"
    >
      <path
        d="M9 11l3 3 8-8"
        stroke={color()}
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
      />
      <path
        d="M20 12v6a2 2 0 01-2 2H6a2 2 0 01-2-2V6a2 2 0 012-2h9"
        stroke={color()}
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
      />
    </svg>
  );
};

/**
 * Thought Bubble Icon - Used for reflections
 * Speech/thought bubble
 */
export const ThoughtIcon: Component<IconProps> = (props) => {
  const size = () => props.size || 16;
  const color = () => props.color || 'currentColor';

  return (
    <svg
      width={size()}
      height={size()}
      viewBox="0 0 24 24"
      fill="none"
      class={props.class}
      style={{ 'flex-shrink': 0, ...props.style }}
      aria-label={props['aria-label'] || 'Thought'}
      role="img"
    >
      <path
        d="M21 11.5a8.38 8.38 0 01-.9 3.8 8.5 8.5 0 01-7.6 4.7 8.38 8.38 0 01-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 01-.9-3.8 8.5 8.5 0 014.7-7.6 8.38 8.38 0 013.8-.9h.5a8.48 8.48 0 018 8v.5z"
        stroke={color()}
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
      />
    </svg>
  );
};

/**
 * Tag Icon - Used for tags and labels
 * Price tag shape
 */
export const TagIcon: Component<IconProps> = (props) => {
  const size = () => props.size || 16;
  const color = () => props.color || 'currentColor';

  return (
    <svg
      width={size()}
      height={size()}
      viewBox="0 0 24 24"
      fill="none"
      class={props.class}
      style={{ 'flex-shrink': 0, ...props.style }}
      aria-label={props['aria-label'] || 'Tag'}
      role="img"
    >
      <path
        d="M20.59 13.41l-7.17 7.17a2 2 0 01-2.83 0L2 12V2h10l8.59 8.59a2 2 0 010 2.82z"
        stroke={color()}
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
      />
      <circle cx="7" cy="7" r="1.5" fill={color()} />
    </svg>
  );
};

/**
 * Trophy Icon - Used for wins/accomplishments
 * Simple trophy shape
 */
export const TrophyIcon: Component<IconProps> = (props) => {
  const size = () => props.size || 16;
  const color = () => props.color || 'currentColor';

  return (
    <svg
      width={size()}
      height={size()}
      viewBox="0 0 24 24"
      fill="none"
      class={props.class}
      style={{ 'flex-shrink': 0, ...props.style }}
      aria-label={props['aria-label'] || 'Trophy'}
      role="img"
    >
      {/* Cup */}
      <path
        d="M8 21h8M12 17v4M6 3h12v6a6 6 0 01-12 0V3z"
        stroke={color()}
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
      />
      {/* Handles */}
      <path
        d="M6 5H4a2 2 0 00-2 2v1a3 3 0 003 3M18 5h2a2 2 0 012 2v1a3 3 0 01-3 3"
        stroke={color()}
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
      />
    </svg>
  );
};

/**
 * Clock Icon - Used for time-related features
 */
export const ClockIcon: Component<IconProps> = (props) => {
  const size = () => props.size || 16;
  const color = () => props.color || 'currentColor';

  return (
    <svg
      width={size()}
      height={size()}
      viewBox="0 0 24 24"
      fill="none"
      class={props.class}
      style={{ 'flex-shrink': 0, ...props.style }}
      aria-label={props['aria-label'] || 'Clock'}
      role="img"
    >
      <circle cx="12" cy="12" r="10" stroke={color()} stroke-width="2" />
      <path
        d="M12 6v6l4 2"
        stroke={color()}
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
      />
    </svg>
  );
};

/**
 * Focus Icon - Used for focus/concentration features
 * Eye with radiating lines
 */
export const FocusIcon: Component<IconProps> = (props) => {
  const size = () => props.size || 16;
  const color = () => props.color || 'currentColor';

  return (
    <svg
      width={size()}
      height={size()}
      viewBox="0 0 24 24"
      fill="none"
      class={props.class}
      style={{ 'flex-shrink': 0, ...props.style }}
      aria-label={props['aria-label'] || 'Focus'}
      role="img"
    >
      {/* Crosshairs */}
      <circle cx="12" cy="12" r="8" stroke={color()} stroke-width="2" />
      <circle cx="12" cy="12" r="3" fill={color()} />
      <path
        d="M12 2v4M12 18v4M2 12h4M18 12h4"
        stroke={color()}
        stroke-width="2"
        stroke-linecap="round"
      />
    </svg>
  );
};

// ============================================================================
// ICON OBJECT (for dynamic access)
// ============================================================================

/**
 * Object containing all Tempo icons for dynamic access
 *
 * Usage:
 *   const IconComponent = TempoIcons[iconName];
 *   <IconComponent size={16} color="#000" />
 */
export const TempoIcons = {
  frog: FrogIcon,
  target: TargetIcon,
  celebration: CelebrationIcon,
  notepad: NotepadIcon,
  pause: PauseIcon,
  chart: ChartIcon,
  check: CheckIcon,
  checklist: ChecklistIcon,
  thought: ThoughtIcon,
  tag: TagIcon,
  trophy: TrophyIcon,
  clock: ClockIcon,
  focus: FocusIcon,
} as const;

export type TempoIconName = keyof typeof TempoIcons;

// ============================================================================
// ICON STRING IDENTIFIERS (for data models that store icon references)
// ============================================================================

/**
 * Icon identifiers for use in data models (replaces emoji strings)
 * These can be stored in localStorage/database and resolved to components
 */
export const ICON_IDS = {
  FROG: 'frog',
  TARGET: 'target',
  CELEBRATION: 'celebration',
  NOTEPAD: 'notepad',
  PAUSE: 'pause',
  CHART: 'chart',
  CHECK: 'check',
  CHECKLIST: 'checklist',
  THOUGHT: 'thought',
  TAG: 'tag',
  TROPHY: 'trophy',
  CLOCK: 'clock',
  FOCUS: 'focus',
} as const;

export type IconId = (typeof ICON_IDS)[keyof typeof ICON_IDS];

/**
 * Get icon component by ID
 */
export function getIconById(id: IconId | string): Component<IconProps> | null {
  return TempoIcons[id as TempoIconName] || null;
}

export default TempoIcons;
