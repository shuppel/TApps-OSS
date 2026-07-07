/**
 * Shared Tempo Components and Services
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

// Services
export { TagService } from './services/tag.service';
export type { TagUsageStats } from './services/tag.service';

// Constants
export { ENTRY_TYPE_COLORS, ENTRY_TYPE_ICONS } from './constants/entry-types';

// Components
export { TagAutocomplete } from './components/TagAutocomplete';
export type { TagAutocompleteProps } from './components/TagAutocomplete';
export { TagChip } from './components/TagChip';
export type { TagChipProps } from './components/TagChip';
export { TagChipGroup } from './components/TagChipGroup';
export type { TagChipGroupProps } from './components/TagChipGroup';
export { MentionChipGroup } from './components/MentionChipGroup';
export type { MentionChipGroupProps } from './components/MentionChipGroup';
export { MentionInput } from './components/MentionInput';
export type { MentionInputProps } from './components/MentionInput';
export { MentionAutocomplete } from './components/MentionAutocomplete';
export type { MentionAutocompleteProps, MentionEntry } from './components/MentionAutocomplete';
export { RichText, mentionsToPlainText, hasMentions } from './components/RichText';
export type { RichTextProps } from './components/RichText';
export { LedgerMentionInput } from './components/LedgerMentionInput';
export type { LedgerMentionInputProps } from './components/LedgerMentionInput';
export { RecurrenceConfig } from './components/RecurrenceConfig';
export type { RecurrenceConfigProps, RecurrenceValue } from './components/RecurrenceConfig';
export { TaskDetailPopover } from './components/TaskDetailPopover';
export type { TaskDetailPopoverProps } from './components/TaskDetailPopover';

// Event Type Utilities & Components
export {
  EventTypeBadge,
  EventTypeConditional,
  isRecurringEvent,
  isOneOffEvent,
  getEventTypeInfo,
  getRecurrenceDescription,
  getEventNoun,
  getEventActionText,
} from './components/EventTypeBadge';
export type { EventTypeBadgeProps, EventTypeInfo, EventType } from './components/EventTypeBadge';
