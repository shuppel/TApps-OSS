/**
 * Cadence Feature Module
 *
 * Cadence = Ledger Event with recurrence configured
 * Provides calendar widget, post-meeting capture, and occurrence tracking.
 */

// Services
export { occurrenceService, type CadenceWithOccurrences } from './services/occurrence.service';

// Components
export { CalendarWidget } from './CalendarWidget';
export { LedgerCadences } from './LedgerCadences';
export { PostMeetingModal } from './PostMeetingModal';
