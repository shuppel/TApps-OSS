/**
 * EventCard - Displays a single calendar event in the brain dump staging area
 * Supports inline editing of event details.
 */
import { Show, createSignal } from 'solid-js';
import {
  CalendarCheck,
  Clock,
  Timer,
  MapPin,
  VideoCamera,
  Users,
  ArrowsClockwise,
  Pencil,
  X,
} from 'phosphor-solid';
import { tempoDesign } from '../../theme/tempo-design';
import { parseLocalDate } from '../../lib/date-utils';
import type { ProcessedEventWithAttendees } from '../types';
import { EventEditForm } from './InlineEdit';

interface EventCardProps {
  event: ProcessedEventWithAttendees;
  onSave: (data: {
    title: string;
    date: string;
    time: string;
    durationMinutes: number;
    location: string;
    isVirtual: boolean;
  }) => void;
  onRemove: () => void;
}

const formatTime = (time: string | undefined): string | null => {
  if (!time) return null;
  const [hours, minutes] = time.split(':');
  const hour = parseInt(hours);
  const ampm = hour >= 12 ? 'PM' : 'AM';
  const displayHour = hour % 12 || 12;
  return `${displayHour}:${minutes} ${ampm}`;
};

const formatDate = (dateStr: string): string => {
  const date = parseLocalDate(dateStr);
  return date.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
};

export const EventCard = (props: EventCardProps) => {
  const [isEditing, setIsEditing] = createSignal(false);

  const handleSave = (data: {
    title: string;
    date: string;
    time: string;
    durationMinutes: number;
    location: string;
    isVirtual: boolean;
  }) => {
    props.onSave(data);
    setIsEditing(false);
  };

  return (
    <div
      style={{
        background: tempoDesign.colors.card,
        border: `1px solid ${tempoDesign.colors.border}`,
        'border-left': '3px solid #EC4899',
        'border-radius': '12px',
        padding: '14px 18px',
      }}
    >
      <Show when={isEditing()}>
        <EventEditForm
          title={props.event.title}
          date={props.event.date}
          time={props.event.time || ''}
          durationMinutes={props.event.durationMinutes}
          location={props.event.location || ''}
          isVirtual={props.event.isVirtual || false}
          onSave={handleSave}
          onCancel={() => setIsEditing(false)}
        />
      </Show>

      <Show when={!isEditing()}>
        <div
          style={{
            display: 'flex',
            'align-items': 'flex-start',
            'justify-content': 'space-between',
            gap: '12px',
          }}
        >
          <div style={{ flex: 1 }}>
            {/* Title + Recurring badge */}
            <div
              style={{
                display: 'flex',
                'align-items': 'center',
                gap: '8px',
                'flex-wrap': 'wrap',
              }}
            >
              <h4
                style={{
                  margin: 0,
                  'font-size': '15px',
                  'font-weight': '600',
                  color: tempoDesign.colors.foreground,
                }}
              >
                {props.event.title}
              </h4>
              <Show when={props.event.isRecurring}>
                <span
                  style={{
                    display: 'inline-flex',
                    'align-items': 'center',
                    gap: '4px',
                    padding: '2px 8px',
                    background: 'rgba(107, 114, 128, 0.15)',
                    'border-radius': '10px',
                    'font-size': '11px',
                    color: tempoDesign.colors.mutedForeground,
                  }}
                >
                  <ArrowsClockwise size={10} />
                  {props.event.recurrenceHint || 'Recurring'}
                </span>
              </Show>
            </div>

            {/* Date, Time, Duration */}
            <div
              style={{
                display: 'flex',
                'flex-wrap': 'wrap',
                gap: '12px',
                'margin-top': '8px',
                'font-size': '13px',
                color: tempoDesign.colors.mutedForeground,
              }}
            >
              <span style={{ display: 'flex', 'align-items': 'center', gap: '4px' }}>
                <CalendarCheck size={13} />
                {formatDate(props.event.date)}
              </span>
              <Show when={props.event.time}>
                <span style={{ display: 'flex', 'align-items': 'center', gap: '4px' }}>
                  <Clock size={13} />
                  {formatTime(props.event.time)}
                </span>
              </Show>
              <span style={{ display: 'flex', 'align-items': 'center', gap: '4px' }}>
                <Timer size={13} />
                {props.event.durationMinutes}m
              </span>
            </div>

            {/* Location */}
            <Show when={props.event.location}>
              <div
                style={{
                  display: 'flex',
                  'align-items': 'center',
                  gap: '4px',
                  'margin-top': '6px',
                  'font-size': '13px',
                  color: tempoDesign.colors.mutedForeground,
                }}
              >
                <Show when={props.event.isVirtual} fallback={<MapPin size={13} />}>
                  <VideoCamera size={13} />
                </Show>
                <span
                  style={{
                    overflow: 'hidden',
                    'text-overflow': 'ellipsis',
                    'white-space': 'nowrap',
                    'max-width': '300px',
                  }}
                >
                  {props.event.location}
                </span>
              </div>
            </Show>

            {/* Attendees */}
            <Show when={props.event.attendees.length > 0}>
              <div
                style={{
                  display: 'flex',
                  'align-items': 'center',
                  gap: '4px',
                  'margin-top': '6px',
                  'font-size': '13px',
                  color: tempoDesign.colors.mutedForeground,
                }}
              >
                <Users size={13} />
                <span>{props.event.attendees.join(', ')}</span>
                <Show when={(props.event.matchedAttendeeIds?.length || 0) > 0}>
                  <span
                    style={{
                      padding: '1px 6px',
                      background: 'rgba(16, 185, 129, 0.15)',
                      'border-radius': '8px',
                      'font-size': '10px',
                      color: '#10B981',
                    }}
                  >
                    {props.event.matchedAttendeeIds?.length} linked
                  </span>
                </Show>
              </div>
            </Show>
          </div>

          {/* Edit & Remove buttons */}
          <div style={{ display: 'flex', gap: '4px', 'flex-shrink': 0 }}>
            <button
              type="button"
              onClick={() => setIsEditing(true)}
              style={{
                display: 'flex',
                'align-items': 'center',
                'justify-content': 'center',
                width: '26px',
                height: '26px',
                border: 'none',
                background: 'transparent',
                cursor: 'pointer',
                'border-radius': '6px',
                color: tempoDesign.colors.mutedForeground,
              }}
              title="Edit event"
            >
              <Pencil size={14} />
            </button>
            <button
              type="button"
              onClick={() => props.onRemove?.()}
              style={{
                display: 'flex',
                'align-items': 'center',
                'justify-content': 'center',
                width: '26px',
                height: '26px',
                border: 'none',
                background: 'transparent',
                cursor: 'pointer',
                'border-radius': '6px',
                color: tempoDesign.colors.mutedForeground,
              }}
              title="Remove event"
            >
              <X size={14} />
            </button>
          </div>
        </div>
      </Show>
    </div>
  );
};
