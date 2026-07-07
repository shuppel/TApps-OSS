// /features/brain-dump/components/ProcessedStories.tsx
import { Show, For, createSignal, createEffect } from 'solid-js';
import {
  Info,
  CalendarCheck,
  Clock,
  MapPin,
  VideoCamera,
  Users,
  ArrowsClockwise,
  X,
  CaretDown,
  CaretUp,
  Pencil,
} from 'phosphor-solid';
import { StoryCard } from './StoryCard';
import type { ProcessedStory } from '../../lib/types';
import type { ProcessedEventWithAttendees } from '../types';
import { tempoDesign } from '../../theme/tempo-design';
import { LedgerService } from '../../ledger/services/ledger.service';
import type { LedgerEntry } from '@shared/core';
import { Input } from '../../ui/input';
import { NeoNumberInput } from '../../ui/neo-number-input';
import { NeoCheckbox } from '../../ui/neo-checkbox';

interface ProcessedStoriesProps {
  stories: ProcessedStory[];
  events?: ProcessedEventWithAttendees[];
  editedDurations: Record<string, number>;
  onDurationChange: (storyTitle: string, newDuration: number) => void;
  onUpdateEventAttendees?: (eventId: string, attendeeIds: string[]) => void;
  onRemoveEvent?: (eventId: string) => void;
  onUpdateEvent?: (
    eventId: string,
    updates: Partial<{
      title: string;
      date: string;
      time: string;
      durationMinutes: number;
      location: string;
      isVirtual: boolean;
    }>
  ) => void;
  onUpdateTask?: (
    storyTitle: string,
    taskIndex: number,
    updates: Partial<{ title: string; duration: number; isFrog: boolean }>
  ) => void;
  onRemoveTask?: (storyTitle: string, taskIndex: number) => void;
  onRemoveStory?: (storyTitle: string) => void;
}

/**
 * EventCard component for displaying extracted calendar events
 */
interface EventCardProps {
  event: ProcessedEventWithAttendees;
  onRemove?: () => void;
  onUpdateAttendees?: (attendeeIds: string[]) => void;
  onUpdate?: (
    updates: Partial<{
      title: string;
      date: string;
      time: string;
      durationMinutes: number;
      location: string;
      isVirtual: boolean;
    }>
  ) => void;
}

const EventCard = (props: EventCardProps) => {
  const [isExpanded, setIsExpanded] = createSignal(false);
  const [isEditing, setIsEditing] = createSignal(false);
  const [availablePeople, setAvailablePeople] = createSignal<LedgerEntry[]>([]);
  const [selectedAttendees, setSelectedAttendees] = createSignal<string[]>([]);
  createEffect(() => setSelectedAttendees(props.event.matchedAttendeeIds || []));

  // Local editing state
  const [editTitle, setEditTitle] = createSignal('');
  const [editDate, setEditDate] = createSignal('');
  const [editTime, setEditTime] = createSignal('');
  const [editDuration, setEditDuration] = createSignal(0);
  const [editLocation, setEditLocation] = createSignal('');
  const [editIsVirtual, setEditIsVirtual] = createSignal(false);
  createEffect(() => setEditTitle(props.event.title));
  createEffect(() => setEditDate(props.event.date));
  createEffect(() => setEditTime(props.event.time || ''));
  createEffect(() => setEditDuration(props.event.durationMinutes));
  createEffect(() => setEditLocation(props.event.location || ''));
  createEffect(() => setEditIsVirtual(props.event.isVirtual || false));

  // Load people from Ledger for attendee selection
  const loadPeople = async () => {
    try {
      const entries = await LedgerService.getAllEntries();
      const people = entries.filter((e) => e.type === 'person' && e.status !== 'archived');
      setAvailablePeople(people);
    } catch {
      // Silently fail - user can still see the event
    }
  };

  // Format time for display
  const formatTime = () => {
    if (!props.event.time) return null;
    const [hours, minutes] = props.event.time.split(':');
    const hour = parseInt(hours);
    const ampm = hour >= 12 ? 'PM' : 'AM';
    const displayHour = hour % 12 || 12;
    return `${displayHour}:${minutes} ${ampm}`;
  };

  // Format date for display
  const formatDate = () => {
    const date = new Date(props.event.date + 'T12:00:00');
    return date.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
  };

  const toggleAttendee = (personId: string) => {
    setSelectedAttendees((prev) => {
      const newList = prev.includes(personId)
        ? prev.filter((id) => id !== personId)
        : [...prev, personId];
      props.onUpdateAttendees?.(newList);
      return newList;
    });
  };

  const handleSaveEdit = () => {
    props.onUpdate?.({
      title: editTitle(),
      date: editDate(),
      time: editTime() || undefined,
      durationMinutes: editDuration(),
      location: editLocation() || undefined,
      isVirtual: editIsVirtual(),
    });
    setIsEditing(false);
  };

  const handleCancelEdit = () => {
    // Reset to original values
    setEditTitle(props.event.title);
    setEditDate(props.event.date);
    setEditTime(props.event.time || '');
    setEditDuration(props.event.durationMinutes);
    setEditLocation(props.event.location || '');
    setEditIsVirtual(props.event.isVirtual || false);
    setIsEditing(false);
  };

  const inputStyle = {
    background: tempoDesign.colors.background,
    border: `1px solid ${tempoDesign.colors.border}`,
    'border-radius': tempoDesign.radius.sm,
    padding: '4px 8px',
    'font-size': tempoDesign.typography.sizes.sm,
    color: tempoDesign.colors.foreground,
    'font-family': tempoDesign.typography.fontFamily,
  };

  return (
    <div
      style={{
        background: tempoDesign.colors.card,
        border: `1px solid ${tempoDesign.colors.cardBorder}`,
        'border-radius': tempoDesign.radius.lg,
        padding: '16px',
        'border-left': `4px solid #EC4899`, // Pink for events
      }}
    >
      {/* Edit Mode */}
      <Show when={isEditing()}>
        <div style={{ display: 'flex', 'flex-direction': 'column', gap: '12px' }}>
          <div style={{ display: 'flex', 'align-items': 'center', gap: '8px' }}>
            <label
              style={{
                'font-size': tempoDesign.typography.sizes.sm,
                color: tempoDesign.colors.mutedForeground,
                width: '60px',
              }}
            >
              Title:
            </label>
            <Input
              value={editTitle()}
              onInput={(e) => setEditTitle(e.currentTarget.value)}
              style={{ flex: 1 }}
            />
          </div>
          <div style={{ display: 'flex', gap: '12px', 'flex-wrap': 'wrap' }}>
            <div style={{ display: 'flex', 'align-items': 'center', gap: '8px' }}>
              <label
                style={{
                  'font-size': tempoDesign.typography.sizes.sm,
                  color: tempoDesign.colors.mutedForeground,
                  width: '60px',
                }}
              >
                Date:
              </label>
              <input
                type="date"
                value={editDate()}
                onInput={(e) => setEditDate(e.currentTarget.value)}
                style={inputStyle}
              />
            </div>
            <div style={{ display: 'flex', 'align-items': 'center', gap: '8px' }}>
              <label
                style={{
                  'font-size': tempoDesign.typography.sizes.sm,
                  color: tempoDesign.colors.mutedForeground,
                }}
              >
                Time:
              </label>
              <input
                type="time"
                value={editTime()}
                onInput={(e) => setEditTime(e.currentTarget.value)}
                style={inputStyle}
              />
            </div>
            <div style={{ display: 'flex', 'align-items': 'center', gap: '8px' }}>
              <label
                style={{
                  'font-size': tempoDesign.typography.sizes.sm,
                  color: tempoDesign.colors.mutedForeground,
                }}
              >
                Duration:
              </label>
              <NeoNumberInput
                value={editDuration()}
                onChange={(val) => setEditDuration(val)}
                min={5}
                step={5}
                suffix="min"
                width="70px"
              />
            </div>
          </div>
          <div style={{ display: 'flex', 'align-items': 'center', gap: '8px' }}>
            <label
              style={{
                'font-size': tempoDesign.typography.sizes.sm,
                color: tempoDesign.colors.mutedForeground,
                width: '60px',
              }}
            >
              Location:
            </label>
            <Input
              value={editLocation()}
              onInput={(e) => setEditLocation(e.currentTarget.value)}
              placeholder="Room name or meeting link"
              style={{ flex: 1 }}
            />
            <label
              style={{
                display: 'flex',
                'align-items': 'center',
                gap: '6px',
                'font-size': tempoDesign.typography.sizes.sm,
                color: tempoDesign.colors.mutedForeground,
                cursor: 'pointer',
              }}
            >
              <NeoCheckbox checked={editIsVirtual()} onChange={(val) => setEditIsVirtual(val)} />
              Virtual
            </label>
          </div>
          <div style={{ display: 'flex', 'justify-content': 'flex-end', gap: '8px' }}>
            <button
              type="button"
              onClick={handleCancelEdit}
              style={{
                padding: '6px 12px',
                background: 'transparent',
                border: `1px solid ${tempoDesign.colors.border}`,
                'border-radius': tempoDesign.radius.sm,
                color: tempoDesign.colors.mutedForeground,
                'font-size': tempoDesign.typography.sizes.sm,
                cursor: 'pointer',
              }}
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSaveEdit}
              style={{
                padding: '6px 12px',
                background: '#EC4899',
                border: 'none',
                'border-radius': tempoDesign.radius.sm,
                color: 'white',
                'font-size': tempoDesign.typography.sizes.sm,
                cursor: 'pointer',
              }}
            >
              Save
            </button>
          </div>
        </div>
      </Show>

      {/* View Mode */}
      <Show when={!isEditing()}>
        {/* Header */}
        <div style={{ display: 'flex', 'align-items': 'flex-start', gap: '12px' }}>
          <div
            style={{
              width: '40px',
              height: '40px',
              'border-radius': tempoDesign.radius.md,
              background: 'rgba(236, 72, 153, 0.15)',
              display: 'flex',
              'align-items': 'center',
              'justify-content': 'center',
              'flex-shrink': 0,
            }}
          >
            <CalendarCheck size={20} color="#EC4899" weight="duotone" />
          </div>

          <div style={{ flex: 1, 'min-width': 0 }}>
            <div style={{ display: 'flex', 'align-items': 'center', gap: '8px' }}>
              <h4
                style={{
                  margin: 0,
                  'font-size': tempoDesign.typography.sizes.base,
                  'font-weight': tempoDesign.typography.weights.semibold,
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
                    'border-radius': tempoDesign.radius.full,
                    'font-size': tempoDesign.typography.sizes.xs,
                    color: tempoDesign.colors.mutedForeground,
                  }}
                >
                  <ArrowsClockwise size={12} />
                  {props.event.recurrenceHint || 'Recurring'}
                </span>
              </Show>
            </div>

            {/* Date, Time, Duration row */}
            <div
              style={{
                display: 'flex',
                'flex-wrap': 'wrap',
                gap: '12px',
                'margin-top': '8px',
                'font-size': tempoDesign.typography.sizes.sm,
                color: tempoDesign.colors.mutedForeground,
              }}
            >
              <span style={{ display: 'flex', 'align-items': 'center', gap: '4px' }}>
                <CalendarCheck size={14} />
                {formatDate()}
              </span>
              <Show when={props.event.time}>
                <span style={{ display: 'flex', 'align-items': 'center', gap: '4px' }}>
                  <Clock size={14} />
                  {formatTime()}
                </span>
              </Show>
              <span style={{ display: 'flex', 'align-items': 'center', gap: '4px' }}>
                <Clock size={14} />
                {props.event.durationMinutes} min
              </span>
            </div>

            {/* Location */}
            <Show when={props.event.location}>
              <div
                style={{
                  display: 'flex',
                  'align-items': 'center',
                  gap: '4px',
                  'margin-top': '8px',
                  'font-size': tempoDesign.typography.sizes.sm,
                  color: tempoDesign.colors.mutedForeground,
                }}
              >
                <Show when={props.event.isVirtual} fallback={<MapPin size={14} />}>
                  <VideoCamera size={14} />
                </Show>
                <span
                  style={{
                    overflow: 'hidden',
                    'text-overflow': 'ellipsis',
                    'white-space': 'nowrap',
                  }}
                >
                  {props.event.location}
                </span>
              </div>
            </Show>

            {/* Attendees preview */}
            <Show when={props.event.attendees.length > 0}>
              <div
                style={{
                  display: 'flex',
                  'align-items': 'center',
                  gap: '4px',
                  'margin-top': '8px',
                  'font-size': tempoDesign.typography.sizes.sm,
                  color: tempoDesign.colors.mutedForeground,
                }}
              >
                <Users size={14} />
                <span>{props.event.attendees.join(', ')}</span>
                <Show when={(props.event.matchedAttendeeIds?.length || 0) > 0}>
                  <span
                    style={{
                      padding: '1px 6px',
                      background: 'rgba(16, 185, 129, 0.15)',
                      'border-radius': tempoDesign.radius.full,
                      'font-size': tempoDesign.typography.sizes.xs,
                      color: '#10B981',
                    }}
                  >
                    {props.event.matchedAttendeeIds?.length} matched
                  </span>
                </Show>
              </div>
            </Show>
          </div>

          {/* Actions */}
          <div style={{ display: 'flex', gap: '4px' }}>
            {/* Edit button */}
            <button
              type="button"
              onClick={() => setIsEditing(true)}
              style={{
                display: 'flex',
                'align-items': 'center',
                'justify-content': 'center',
                width: '28px',
                height: '28px',
                border: 'none',
                background: 'transparent',
                cursor: 'pointer',
                'border-radius': tempoDesign.radius.sm,
                color: tempoDesign.colors.mutedForeground,
              }}
              title="Edit event"
            >
              <Pencil size={16} />
            </button>
            <Show when={props.event.attendees.length > 0}>
              <button
                type="button"
                onClick={() => {
                  if (!isExpanded()) loadPeople();
                  setIsExpanded(!isExpanded());
                }}
                style={{
                  display: 'flex',
                  'align-items': 'center',
                  'justify-content': 'center',
                  width: '28px',
                  height: '28px',
                  border: 'none',
                  background: 'transparent',
                  cursor: 'pointer',
                  'border-radius': tempoDesign.radius.sm,
                  color: tempoDesign.colors.mutedForeground,
                }}
                title="Edit attendee links"
              >
                <Show when={isExpanded()} fallback={<CaretDown size={16} />}>
                  <CaretUp size={16} />
                </Show>
              </button>
            </Show>
            <button
              type="button"
              onClick={() => props.onRemove?.()}
              style={{
                display: 'flex',
                'align-items': 'center',
                'justify-content': 'center',
                width: '28px',
                height: '28px',
                border: 'none',
                background: 'transparent',
                cursor: 'pointer',
                'border-radius': tempoDesign.radius.sm,
                color: tempoDesign.colors.mutedForeground,
              }}
              title="Remove event"
            >
              <X size={16} />
            </button>
          </div>
        </div>

        {/* Expanded attendee selection */}
        <Show when={isExpanded()}>
          <div
            style={{
              'margin-top': '16px',
              'padding-top': '16px',
              'border-top': `1px solid ${tempoDesign.colors.border}`,
            }}
          >
            <p
              style={{
                margin: '0 0 8px',
                'font-size': tempoDesign.typography.sizes.sm,
                color: tempoDesign.colors.mutedForeground,
              }}
            >
              Link attendees to Ledger entries:
            </p>
            <div style={{ display: 'flex', 'flex-wrap': 'wrap', gap: '8px' }}>
              <For each={availablePeople()}>
                {(person) => {
                  const isSelected = () => selectedAttendees().includes(person.id);
                  return (
                    <button
                      type="button"
                      onClick={() => toggleAttendee(person.id)}
                      style={{
                        padding: '6px 12px',
                        border: `1px solid ${isSelected() ? '#10B981' : tempoDesign.colors.border}`,
                        'border-radius': tempoDesign.radius.full,
                        background: isSelected() ? 'rgba(16, 185, 129, 0.15)' : 'transparent',
                        color: isSelected() ? '#10B981' : tempoDesign.colors.foreground,
                        'font-size': tempoDesign.typography.sizes.sm,
                        cursor: 'pointer',
                        transition: 'all 0.15s',
                      }}
                    >
                      {person.name}
                    </button>
                  );
                }}
              </For>
              <Show when={availablePeople().length === 0}>
                <span
                  style={{
                    'font-size': tempoDesign.typography.sizes.sm,
                    color: tempoDesign.colors.mutedForeground,
                    'font-style': 'italic',
                  }}
                >
                  No people in Ledger yet
                </span>
              </Show>
            </div>
          </div>
        </Show>
      </Show>
    </div>
  );
};

export const ProcessedStories = (props: ProcessedStoriesProps) => {
  // Check for potential session planning issues
  const hasLongStories = () => props.stories.some((story) => story.estimatedDuration > 90);
  const hasLongTasks = () =>
    props.stories.some((story) => story.tasks.some((task) => task.duration > 60));

  const hasContent = () => props.stories.length > 0 || (props.events?.length || 0) > 0;

  // Only render if there are stories or events
  return (
    <Show when={hasContent()}>
      <div style={{ display: 'flex', 'flex-direction': 'column', gap: '16px' }}>
        {/* Productivity optimization warning */}
        <Show when={hasLongStories() || hasLongTasks()}>
          <div
            style={{
              background: tempoDesign.colors.amber[50],
              border: `1px solid ${tempoDesign.colors.amber[200]}`,
              'border-radius': tempoDesign.radius.lg,
              padding: '16px',
            }}
          >
            <div style={{ display: 'flex', gap: '8px' }}>
              <Info
                style={{
                  height: '16px',
                  width: '16px',
                  color: tempoDesign.colors.amber[600],
                  'flex-shrink': 0,
                  'margin-top': '2px',
                }}
              />
              <div>
                <h4
                  style={{
                    'font-weight': tempoDesign.typography.weights.medium,
                    'font-size': tempoDesign.typography.sizes.sm,
                    color: tempoDesign.colors.amber[900],
                    margin: 0,
                  }}
                >
                  Productivity Optimization
                </h4>
                <div style={{ 'margin-top': '8px' }}>
                  <p
                    style={{
                      'font-size': tempoDesign.typography.sizes.sm,
                      color: tempoDesign.colors.amber[800],
                      margin: 0,
                    }}
                  >
                    Duration adjustments recommended to optimize focus and efficiency:
                  </p>
                  <ul
                    style={{
                      'margin-top': '8px',
                      'font-size': tempoDesign.typography.sizes.xs,
                      color: tempoDesign.colors.amber[700],
                      margin: '8px 0 0 0',
                      padding: 0,
                      'list-style': 'none',
                      display: 'flex',
                      'flex-direction': 'column',
                      gap: '4px',
                    }}
                  >
                    <Show when={hasLongStories()}>
                      <li>
                        Work blocks exceeding 90 minutes require strategic breaks to maintain
                        cognitive performance
                      </li>
                    </Show>
                    <Show when={hasLongTasks()}>
                      <li>
                        Tasks over 60 minutes benefit from division into focused, manageable
                        segments
                      </li>
                    </Show>
                    <li>
                      Consider refining durations or restructuring complex tasks for optimal session
                      planning
                    </li>
                  </ul>
                </div>
              </div>
            </div>
          </div>
        </Show>

        {/* Events Section */}
        <Show when={props.events && props.events.length > 0}>
          <div style={{ display: 'flex', 'flex-direction': 'column', gap: '12px' }}>
            <div style={{ display: 'flex', 'align-items': 'center', gap: '8px' }}>
              <CalendarCheck size={18} color="#EC4899" weight="duotone" />
              <h3
                style={{
                  'font-weight': tempoDesign.typography.weights.medium,
                  margin: 0,
                  color: tempoDesign.colors.foreground,
                }}
              >
                Calendar Events
              </h3>
              <span
                style={{
                  padding: '2px 8px',
                  background: 'rgba(236, 72, 153, 0.15)',
                  'border-radius': tempoDesign.radius.full,
                  'font-size': tempoDesign.typography.sizes.xs,
                  color: '#EC4899',
                }}
              >
                {props.events!.length} event{props.events!.length === 1 ? '' : 's'} will be added to
                Ledger
              </span>
            </div>

            <div style={{ display: 'flex', 'flex-direction': 'column', gap: '12px' }}>
              <For each={props.events}>
                {(event) => (
                  <EventCard
                    event={event}
                    onRemove={() => props.onRemoveEvent?.(event.id)}
                    onUpdateAttendees={(ids) => props.onUpdateEventAttendees?.(event.id, ids)}
                    onUpdate={(updates) => props.onUpdateEvent?.(event.id, updates)}
                  />
                )}
              </For>
            </div>
          </div>
        </Show>

        {/* Stories/Tasks Section */}
        <Show when={props.stories.length > 0}>
          <h3 style={{ 'font-weight': tempoDesign.typography.weights.medium, margin: 0 }}>
            Focus Block Analysis
          </h3>

          <div style={{ display: 'flex', 'flex-direction': 'column', gap: '16px' }}>
            <For each={props.stories}>
              {(story) => (
                <StoryCard
                  story={story}
                  editedDuration={props.editedDurations[story.title] || story.estimatedDuration}
                  onDurationChange={props.onDurationChange}
                  onUpdateTask={(taskIndex, updates) =>
                    props.onUpdateTask?.(story.title, taskIndex, updates)
                  }
                  onRemoveTask={(taskIndex) => props.onRemoveTask?.(story.title, taskIndex)}
                  onRemoveStory={() => props.onRemoveStory?.(story.title)}
                />
              )}
            </For>
          </div>
        </Show>
      </div>
    </Show>
  );
};
