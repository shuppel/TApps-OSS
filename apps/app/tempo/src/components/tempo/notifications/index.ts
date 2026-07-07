/**
 * Notification Center Module
 *
 * Global notification system for Tempo.
 * Provides threat detection, follow-up tracking, and accountability metrics.
 */

export { NotificationBell } from './NotificationBell';
export { NotificationCenter } from './NotificationCenter';
export { CompleteTaskConfirmModal } from './CompleteTaskConfirmModal';
export { RescheduleTaskModal } from './RescheduleTaskModal';
export { threatAggregationService, type Threat } from './services/threat-aggregation.service';
