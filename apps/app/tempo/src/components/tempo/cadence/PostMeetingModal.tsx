/**
 * Post-Meeting Modal
 *
 * Captures meeting outcomes after a cadence occurrence ends.
 * Records attendance, duration, notes, and follow-up tasks.
 */

import { Component, For, Show, createSignal, createEffect } from 'solid-js';
import { X, Check, Clock, User, FileText, Plus, Trash } from 'phosphor-solid';
import { tempoDesign } from '../theme/tempo-design';
import { Select } from '../ui/select';
import { occurrenceService, type CadenceWithOccurrences } from './services/occurrence.service';
import {
  OCCURRENCE_STATUS_CONFIG,
  type EventOccurrence,
  type AttendeeStatus,
} from '@shared/core';
import type { LedgerEntry } from '@shared/core';
import { logger } from '@shared/auth';

const log = logger.create('PostMeetingModal');

interface PostMeetingModalProps {
  isOpen: boolean;
  cadence: CadenceWithOccurrences | null;
  onClose: () => void;
  onSave: (occurrence: Omit<EventOccurrence, 'id' | 'loggedAt'>, followUpTexts: string[]) => void;
}

type OccurrenceStatus = 'attended' | 'missed' | 'rescheduled' | 'cancelled';

export const PostMeetingModal: Component<PostMeetingModalProps> = (props) => {
  const [status, setStatus] = createSignal<OccurrenceStatus>('attended');
  const [actualDuration, setActualDuration] = createSignal<number>(30);
  const [notes, setNotes] = createSignal('');
  const [attendees, setAttendees] = createSignal<LedgerEntry[]>([]);
  const [attendeeStatuses, setAttendeeStatuses] = createSignal<Map<string, AttendeeStatus>>(
    new Map()
  );
  const [followUps, setFollowUps] = createSignal<string[]>([]);
  const [newFollowUp, setNewFollowUp] = createSignal('');

  // Load attendees when cadence changes
  createEffect(() => {
    const cadence = props.cadence;
    if (cadence) {
      // Reset form state when modal opens with new cadence
      setStatus('attended');
      setNotes('');
      setFollowUps([]);
      setNewFollowUp('');

      // Set default duration from event meta
      const duration = cadence.eventMeta?.durationMinutes || 30;
      setActualDuration(duration);

      // Load attendees asynchronously
      occurrenceService.getAttendees(cadence.id).then((linkedAttendees) => {
        setAttendees(linkedAttendees);

        // Initialize attendee statuses
        const statusMap = new Map<string, AttendeeStatus>();
        for (const attendee of linkedAttendees) {
          statusMap.set(attendee.id, {
            entryId: attendee.id,
            attended: true,
            punctuality: 'on-time',
          });
        }
        setAttendeeStatuses(statusMap);
      });
    }
  });

  const handleStatusChange = (newStatus: OccurrenceStatus) => {
    setStatus(newStatus);
  };

  const handleAttendeeStatusChange = (
    attendeeId: string,
    field: 'attended' | 'punctuality',
    value: boolean | string
  ) => {
    setAttendeeStatuses((prev) => {
      const updated = new Map(prev);
      const current = updated.get(attendeeId) || { entryId: attendeeId, attended: true };
      if (field === 'attended') {
        updated.set(attendeeId, { ...current, attended: value as boolean });
      } else {
        updated.set(attendeeId, {
          ...current,
          punctuality: value as 'on-time' | 'late' | 'no-show',
        });
      }
      return updated;
    });
  };

  const addFollowUp = () => {
    const text = newFollowUp().trim();
    if (text) {
      setFollowUps((prev) => [...prev, text]);
      setNewFollowUp('');
    }
  };

  const removeFollowUp = (index: number) => {
    setFollowUps((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSave = () => {
    if (!props.cadence) return;

    const followUpTexts = followUps().filter((t) => t.trim().length > 0);

    const occurrence: Omit<EventOccurrence, 'id' | 'loggedAt'> = {
      date: props.cadence.nextOccurrence.toISOString().split('T')[0],
      status: status(),
      actualDurationMinutes: status() === 'attended' ? actualDuration() : undefined,
      attendeeStatus: status() === 'attended' ? Array.from(attendeeStatuses().values()) : undefined,
      notes: notes().trim() || undefined,
      followUpTaskIds: [], // Will be populated by caller after tasks are created
    };

    log.info('Saving occurrence', {
      cadenceId: props.cadence.id,
      occurrence,
      followUpCount: followUpTexts.length,
    });
    props.onSave(occurrence, followUpTexts);
  };

  const handleSkip = () => {
    props.onClose();
  };

  return (
    <Show when={props.isOpen && props.cadence}>
      <div
        style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          background: 'rgba(0, 0, 0, 0.7)',
          display: 'flex',
          'align-items': 'center',
          'justify-content': 'center',
          'z-index': 1000,
        }}
      >
        <div
          style={{
            background: tempoDesign.colors.card,
            'border-radius': tempoDesign.radius.lg,
            border: `1px solid ${tempoDesign.colors.cardBorder}`,
            width: '100%',
            'max-width': '480px',
            'max-height': '90vh',
            overflow: 'auto',
            'box-sizing': 'border-box',
          }}
        >
          {/* Header */}
          <div
            style={{
              display: 'flex',
              'align-items': 'center',
              'justify-content': 'space-between',
              padding: tempoDesign.spacing.lg,
              'border-bottom': `1px solid ${tempoDesign.colors.border}`,
            }}
          >
            <div>
              <h2
                style={{
                  margin: 0,
                  'font-size': tempoDesign.typography.sizes.lg,
                  'font-weight': tempoDesign.typography.weights.semibold,
                  color: tempoDesign.colors.foreground,
                }}
              >
                Meeting Complete
              </h2>
              <p
                style={{
                  margin: `${tempoDesign.spacing.xs} 0 0`,
                  'font-size': tempoDesign.typography.sizes.sm,
                  color: tempoDesign.colors.mutedForeground,
                }}
              >
                {props.cadence?.name}
              </p>
            </div>
            <button
              onClick={() => props.onClose()}
              style={{
                background: 'transparent',
                border: 'none',
                cursor: 'pointer',
                color: tempoDesign.colors.mutedForeground,
                padding: tempoDesign.spacing.xs,
              }}
            >
              <X size={20} />
            </button>
          </div>

          {/* Content */}
          <div style={{ padding: tempoDesign.spacing.lg }}>
            {/* Meeting Status */}
            <div style={{ 'margin-bottom': tempoDesign.spacing.lg }}>
              <label
                style={{
                  display: 'block',
                  'font-size': tempoDesign.typography.sizes.sm,
                  'font-weight': tempoDesign.typography.weights.medium,
                  color: tempoDesign.colors.foreground,
                  'margin-bottom': tempoDesign.spacing.sm,
                }}
              >
                Did this meeting happen?
              </label>
              <div style={{ display: 'flex', gap: tempoDesign.spacing.sm, 'flex-wrap': 'wrap' }}>
                <For each={['attended', 'rescheduled', 'cancelled'] as OccurrenceStatus[]}>
                  {(s) => (
                    <button
                      onClick={() => handleStatusChange(s)}
                      style={{
                        padding: `${tempoDesign.spacing.sm} ${tempoDesign.spacing.md}`,
                        'border-radius': tempoDesign.radius.md,
                        border: `1px solid ${status() === s ? OCCURRENCE_STATUS_CONFIG[s].color : tempoDesign.colors.border}`,
                        background:
                          status() === s ? OCCURRENCE_STATUS_CONFIG[s].bgColor : 'transparent',
                        color:
                          status() === s
                            ? OCCURRENCE_STATUS_CONFIG[s].color
                            : tempoDesign.colors.foreground,
                        cursor: 'pointer',
                        'font-size': tempoDesign.typography.sizes.sm,
                        transition: `all ${tempoDesign.transitions.fast}`,
                      }}
                    >
                      {OCCURRENCE_STATUS_CONFIG[s].label}
                    </button>
                  )}
                </For>
              </div>
            </div>

            {/* Attendees (only if attended) */}
            <Show when={status() === 'attended' && attendees().length > 0}>
              <div style={{ 'margin-bottom': tempoDesign.spacing.lg }}>
                <label
                  style={{
                    display: 'block',
                    'font-size': tempoDesign.typography.sizes.sm,
                    'font-weight': tempoDesign.typography.weights.medium,
                    color: tempoDesign.colors.foreground,
                    'margin-bottom': tempoDesign.spacing.sm,
                  }}
                >
                  Attendees
                </label>
                <div
                  style={{
                    display: 'flex',
                    'flex-direction': 'column',
                    gap: tempoDesign.spacing.sm,
                  }}
                >
                  <For each={attendees()}>
                    {(attendee) => {
                      const currentStatus = () => attendeeStatuses().get(attendee.id);
                      return (
                        <div
                          style={{
                            display: 'flex',
                            'align-items': 'center',
                            gap: tempoDesign.spacing.sm,
                            padding: tempoDesign.spacing.sm,
                            background: tempoDesign.colors.muted,
                            'border-radius': tempoDesign.radius.sm,
                          }}
                        >
                          <User size={16} style={{ color: tempoDesign.colors.mutedForeground }} />
                          <span
                            style={{
                              flex: 1,
                              'font-size': tempoDesign.typography.sizes.sm,
                              color: tempoDesign.colors.foreground,
                            }}
                          >
                            {attendee.name}
                          </span>
                          <Select
                            value={currentStatus()?.punctuality || 'on-time'}
                            onChange={(value) =>
                              handleAttendeeStatusChange(attendee.id, 'punctuality', value)
                            }
                            options={[
                              { value: 'on-time', label: 'On Time' },
                              { value: 'late', label: 'Late' },
                              { value: 'no-show', label: 'No Show' },
                            ]}
                            width="100px"
                            aria-label={`${attendee.name} punctuality`}
                          />
                        </div>
                      );
                    }}
                  </For>
                </div>
              </div>
            </Show>

            {/* Duration (only if attended) */}
            <Show when={status() === 'attended'}>
              <div style={{ 'margin-bottom': tempoDesign.spacing.lg }}>
                <label
                  style={{
                    display: 'flex',
                    'align-items': 'center',
                    gap: tempoDesign.spacing.xs,
                    'font-size': tempoDesign.typography.sizes.sm,
                    'font-weight': tempoDesign.typography.weights.medium,
                    color: tempoDesign.colors.foreground,
                    'margin-bottom': tempoDesign.spacing.sm,
                  }}
                >
                  <Clock size={14} />
                  Actual Duration
                </label>
                <div
                  style={{ display: 'flex', 'align-items': 'center', gap: tempoDesign.spacing.sm }}
                >
                  <input
                    type="number"
                    min="5"
                    max="480"
                    value={actualDuration()}
                    onInput={(e) => setActualDuration(parseInt(e.currentTarget.value) || 30)}
                    style={{
                      width: '80px',
                      padding: tempoDesign.spacing.sm,
                      'border-radius': tempoDesign.radius.sm,
                      border: `1px solid ${tempoDesign.colors.border}`,
                      background: tempoDesign.colors.background,
                      color: tempoDesign.colors.foreground,
                      'font-size': tempoDesign.typography.sizes.sm,
                    }}
                  />
                  <span
                    style={{
                      color: tempoDesign.colors.mutedForeground,
                      'font-size': tempoDesign.typography.sizes.sm,
                    }}
                  >
                    minutes (scheduled: {props.cadence?.eventMeta?.durationMinutes || 30})
                  </span>
                </div>
              </div>
            </Show>

            {/* Notes */}
            <div style={{ 'margin-bottom': tempoDesign.spacing.lg }}>
              <label
                style={{
                  display: 'flex',
                  'align-items': 'center',
                  gap: tempoDesign.spacing.xs,
                  'font-size': tempoDesign.typography.sizes.sm,
                  'font-weight': tempoDesign.typography.weights.medium,
                  color: tempoDesign.colors.foreground,
                  'margin-bottom': tempoDesign.spacing.sm,
                }}
              >
                <FileText size={14} />
                Quick Notes
              </label>
              <textarea
                value={notes()}
                onInput={(e) => setNotes(e.currentTarget.value)}
                placeholder="Key takeaways, decisions made..."
                style={{
                  width: '100%',
                  'min-height': '80px',
                  padding: tempoDesign.spacing.sm,
                  'border-radius': tempoDesign.radius.sm,
                  border: `1px solid ${tempoDesign.colors.border}`,
                  background: tempoDesign.colors.background,
                  color: tempoDesign.colors.foreground,
                  'font-size': tempoDesign.typography.sizes.sm,
                  'font-family': tempoDesign.typography.monoFamily,
                  resize: 'vertical',
                  'box-sizing': 'border-box',
                }}
              />
            </div>

            {/* Follow-up Tasks */}
            <div style={{ 'margin-bottom': tempoDesign.spacing.lg }}>
              <label
                style={{
                  display: 'block',
                  'font-size': tempoDesign.typography.sizes.sm,
                  'font-weight': tempoDesign.typography.weights.medium,
                  color: tempoDesign.colors.foreground,
                  'margin-bottom': tempoDesign.spacing.sm,
                }}
              >
                Follow-up Tasks
              </label>
              <div
                style={{
                  display: 'flex',
                  gap: tempoDesign.spacing.sm,
                  'margin-bottom': tempoDesign.spacing.sm,
                }}
              >
                <input
                  type="text"
                  value={newFollowUp()}
                  onInput={(e) => setNewFollowUp(e.currentTarget.value)}
                  onKeyDown={(e) => e.key === 'Enter' && addFollowUp()}
                  placeholder="Add a follow-up task..."
                  style={{
                    flex: 1,
                    padding: tempoDesign.spacing.sm,
                    'border-radius': tempoDesign.radius.sm,
                    border: `1px solid ${tempoDesign.colors.border}`,
                    background: tempoDesign.colors.background,
                    color: tempoDesign.colors.foreground,
                    'font-size': tempoDesign.typography.sizes.sm,
                  }}
                />
                <button
                  onClick={addFollowUp}
                  style={{
                    padding: tempoDesign.spacing.sm,
                    'border-radius': tempoDesign.radius.sm,
                    border: 'none',
                    background: tempoDesign.colors.secondary,
                    color: tempoDesign.colors.foreground,
                    cursor: 'pointer',
                  }}
                >
                  <Plus size={16} />
                </button>
              </div>
              <Show when={followUps().length > 0}>
                <div
                  style={{
                    display: 'flex',
                    'flex-direction': 'column',
                    gap: tempoDesign.spacing.xs,
                  }}
                >
                  <For each={followUps()}>
                    {(task, index) => (
                      <div
                        style={{
                          display: 'flex',
                          'align-items': 'center',
                          gap: tempoDesign.spacing.sm,
                          padding: tempoDesign.spacing.sm,
                          background: tempoDesign.colors.muted,
                          'border-radius': tempoDesign.radius.sm,
                        }}
                      >
                        <Check size={14} style={{ color: tempoDesign.colors.mutedForeground }} />
                        <span
                          style={{
                            flex: 1,
                            'font-size': tempoDesign.typography.sizes.sm,
                            color: tempoDesign.colors.foreground,
                          }}
                        >
                          {task}
                        </span>
                        <button
                          onClick={() => removeFollowUp(index())}
                          style={{
                            background: 'transparent',
                            border: 'none',
                            cursor: 'pointer',
                            color: tempoDesign.colors.mutedForeground,
                            padding: '2px',
                          }}
                        >
                          <Trash size={14} />
                        </button>
                      </div>
                    )}
                  </For>
                </div>
              </Show>
            </div>
          </div>

          {/* Footer */}
          <div
            style={{
              display: 'flex',
              'justify-content': 'flex-end',
              gap: tempoDesign.spacing.sm,
              padding: tempoDesign.spacing.lg,
              'border-top': `1px solid ${tempoDesign.colors.border}`,
            }}
          >
            <button
              onClick={handleSkip}
              style={{
                padding: `${tempoDesign.spacing.sm} ${tempoDesign.spacing.lg}`,
                'border-radius': tempoDesign.radius.md,
                border: `1px solid ${tempoDesign.colors.border}`,
                background: 'transparent',
                color: tempoDesign.colors.foreground,
                cursor: 'pointer',
                'font-size': tempoDesign.typography.sizes.sm,
              }}
            >
              Skip
            </button>
            <button
              onClick={handleSave}
              style={{
                padding: `${tempoDesign.spacing.sm} ${tempoDesign.spacing.lg}`,
                'border-radius': tempoDesign.radius.md,
                border: 'none',
                background: tempoDesign.colors.primary,
                color: tempoDesign.colors.primaryForeground,
                cursor: 'pointer',
                'font-size': tempoDesign.typography.sizes.sm,
                'font-weight': tempoDesign.typography.weights.medium,
              }}
            >
              Save & Close
            </button>
          </div>
        </div>
      </div>
    </Show>
  );
};
