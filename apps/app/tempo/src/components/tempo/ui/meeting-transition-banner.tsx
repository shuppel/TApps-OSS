/**
 * MeetingTransitionBanner - Upcoming meeting warning for Tempo
 *
 * Displays a banner when a meeting/cadence is approaching within the
 * user-configured transition time (default 5 minutes). Shows meeting
 * details and options to prepare for the transition.
 *
 * When a meeting starts (time has arrived), offers to start the meeting
 * timer which will pause any active focus block.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Component, Show, createSignal, createEffect, onCleanup, createMemo } from 'solid-js';
import { useNavigate } from '@tanstack/solid-router';
import { CalendarBlank, Play, X, Clock, VideoCamera, MapPin } from 'phosphor-solid';
import { tempoDesign } from '../theme/tempo-design';
import { TempoSettingsService } from '../services/tempo-settings.service';
import {
  occurrenceService,
  type CadenceWithOccurrences,
} from '../cadence/services/occurrence.service';
import { logger } from '@shared/auth';

const log = logger.create('MeetingTransition');

export interface MeetingTransitionState {
  cadence: CadenceWithOccurrences;
  minutesUntilStart: number;
  isStarting: boolean; // True when meeting time has arrived
}

interface MeetingTransitionBannerProps {
  /** Called when user clicks "Start Meeting" - parent handles timer creation */
  onStartMeeting?: (cadence: CadenceWithOccurrences) => void;
  /** Called when user dismisses the banner for this meeting */
  onDismiss?: (cadenceId: string) => void;
}

export const MeetingTransitionBanner: Component<MeetingTransitionBannerProps> = (props) => {
  const navigate = useNavigate();
  const [upcomingMeeting, setUpcomingMeeting] = createSignal<MeetingTransitionState | null>(null);
  const [dismissedMeetings, setDismissedMeetings] = createSignal<Set<string>>(new Set());

  // Check for upcoming meetings periodically
  createEffect(() => {
    const checkUpcoming = async () => {
      try {
        const transitionMinutes = TempoSettingsService.getMeetingTransitionMinutes();
        const now = new Date();

        // Get cadences happening within transition window
        const upcoming = await occurrenceService.getUpcomingCadences(1); // Next hour

        // Find the first meeting within transition window that isn't dismissed
        for (const cadence of upcoming) {
          if (dismissedMeetings().has(cadence.id)) continue;

          const msUntilStart = cadence.nextOccurrence.getTime() - now.getTime();
          const minutesUntilStart = Math.floor(msUntilStart / 60000);

          // Within transition window or already started (up to 30 min past)
          if (minutesUntilStart <= transitionMinutes && minutesUntilStart >= -30) {
            setUpcomingMeeting({
              cadence,
              minutesUntilStart: Math.max(0, minutesUntilStart),
              isStarting: minutesUntilStart <= 0,
            });
            return;
          }
        }

        // No meeting in window
        setUpcomingMeeting(null);
      } catch (error) {
        log.error('Failed to check upcoming meetings', error);
      }
    };

    // Check immediately and then every 30 seconds
    checkUpcoming();
    const interval = setInterval(checkUpcoming, 30000);

    onCleanup(() => clearInterval(interval));
  });

  const handleDismiss = () => {
    const meeting = upcomingMeeting();
    if (meeting) {
      setDismissedMeetings((prev) => new Set([...prev, meeting.cadence.id]));
      props.onDismiss?.(meeting.cadence.id);
      setUpcomingMeeting(null);
    }
  };

  const handleStartMeeting = () => {
    const meeting = upcomingMeeting();
    if (meeting) {
      props.onStartMeeting?.(meeting.cadence);
    }
  };

  const handleViewCadence = () => {
    const meeting = upcomingMeeting();
    if (meeting) {
      navigate({ to: `/tempo/ledger/${meeting.cadence.id}` });
    }
  };

  // Format the meeting time
  const meetingTime = createMemo(() => {
    const meeting = upcomingMeeting();
    if (!meeting) return '';
    return meeting.cadence.nextOccurrence.toLocaleTimeString('en-US', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    });
  });

  return (
    <Show when={upcomingMeeting()}>
      <div
        role="alert"
        aria-live="polite"
        style={{
          background: upcomingMeeting()?.isStarting
            ? `linear-gradient(135deg, ${tempoDesign.colors.destructive}15, ${tempoDesign.colors.destructive}08)`
            : `linear-gradient(135deg, #EC489915, #EC489908)`,
          border: `1px solid ${upcomingMeeting()?.isStarting ? tempoDesign.colors.destructive + '40' : '#EC489940'}`,
          'border-radius': tempoDesign.radius.lg,
          padding: '12px 16px',
          'margin-bottom': '16px',
          display: 'flex',
          'align-items': 'center',
          'justify-content': 'space-between',
          gap: '12px',
          'font-family': tempoDesign.typography.fontFamily,
          'flex-wrap': 'wrap',
        }}
      >
        {/* Left: Icon + Info */}
        <div
          style={{
            display: 'flex',
            'align-items': 'center',
            gap: '12px',
            'min-width': '0',
            flex: '1',
          }}
        >
          {/* Meeting icon */}
          <div
            style={{
              width: '36px',
              height: '36px',
              'min-width': '36px',
              'border-radius': tempoDesign.radius.full,
              background: upcomingMeeting()?.isStarting
                ? tempoDesign.colors.destructive
                : '#EC4899',
              display: 'flex',
              'align-items': 'center',
              'justify-content': 'center',
              animation: upcomingMeeting()?.isStarting
                ? 'meetingPulse 1s ease-in-out infinite'
                : 'none',
            }}
          >
            <Show
              when={upcomingMeeting()?.cadence.eventMeta?.isVirtual}
              fallback={<CalendarBlank size={18} color="white" weight="bold" />}
            >
              <VideoCamera size={18} color="white" weight="bold" />
            </Show>
          </div>

          {/* Text info */}
          <div style={{ 'min-width': '0', overflow: 'hidden', flex: '1' }}>
            <div
              style={{
                'font-size': tempoDesign.typography.sizes.xs,
                color: upcomingMeeting()?.isStarting
                  ? tempoDesign.colors.destructive
                  : tempoDesign.colors.mutedForeground,
                'line-height': '1.3',
                'font-weight': upcomingMeeting()?.isStarting
                  ? tempoDesign.typography.weights.semibold
                  : 'normal',
              }}
            >
              <Show
                when={upcomingMeeting()?.isStarting}
                fallback={`Meeting in ${upcomingMeeting()?.minutesUntilStart ?? 0} min`}
              >
                Meeting starting now
              </Show>
            </div>
            <div
              style={{
                'font-size': tempoDesign.typography.sizes.base,
                'font-weight': tempoDesign.typography.weights.medium,
                color: tempoDesign.colors.foreground,
                'line-height': '1.4',
                'white-space': 'nowrap',
                overflow: 'hidden',
                'text-overflow': 'ellipsis',
              }}
            >
              {upcomingMeeting()?.cadence.name}
            </div>

            {/* Meeting details row */}
            <div
              style={{
                display: 'flex',
                'align-items': 'center',
                gap: '12px',
                'margin-top': '4px',
                'font-size': tempoDesign.typography.sizes.xs,
                color: tempoDesign.colors.mutedForeground,
              }}
            >
              <span style={{ display: 'flex', 'align-items': 'center', gap: '4px' }}>
                <Clock size={12} />
                {meetingTime()}
              </span>
              <Show when={upcomingMeeting()?.cadence.eventMeta?.durationMinutes}>
                <span>({upcomingMeeting()?.cadence.eventMeta?.durationMinutes}min)</span>
              </Show>
              <Show when={upcomingMeeting()?.cadence.eventMeta?.location}>
                <span style={{ display: 'flex', 'align-items': 'center', gap: '4px' }}>
                  <MapPin size={12} />
                  {upcomingMeeting()?.cadence.eventMeta?.location}
                </span>
              </Show>
            </div>
          </div>
        </div>

        {/* Right: Actions */}
        <div style={{ display: 'flex', 'align-items': 'center', gap: '8px' }}>
          {/* Start Meeting button (prominent when meeting is starting) */}
          <Show when={upcomingMeeting()?.isStarting}>
            <button
              onClick={handleStartMeeting}
              style={{
                display: 'flex',
                'align-items': 'center',
                gap: '6px',
                padding: '8px 16px',
                background: tempoDesign.colors.destructive,
                color: 'white',
                border: 'none',
                'border-radius': tempoDesign.radius.md,
                cursor: 'pointer',
                'font-size': tempoDesign.typography.sizes.sm,
                'font-weight': tempoDesign.typography.weights.medium,
                'font-family': tempoDesign.typography.fontFamily,
                'white-space': 'nowrap',
                transition: `opacity ${tempoDesign.transitions.fast}`,
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.opacity = '0.9';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.opacity = '1';
              }}
            >
              <Play size={16} weight="fill" />
              Start Meeting
            </button>
          </Show>

          {/* View cadence button */}
          <button
            onClick={handleViewCadence}
            style={{
              display: 'flex',
              'align-items': 'center',
              gap: '6px',
              padding: '8px 12px',
              background: 'transparent',
              color: upcomingMeeting()?.isStarting ? tempoDesign.colors.destructive : '#EC4899',
              border: `1px solid ${upcomingMeeting()?.isStarting ? tempoDesign.colors.destructive : '#EC4899'}`,
              'border-radius': tempoDesign.radius.md,
              cursor: 'pointer',
              'font-size': tempoDesign.typography.sizes.sm,
              'font-weight': tempoDesign.typography.weights.medium,
              'font-family': tempoDesign.typography.fontFamily,
              'white-space': 'nowrap',
              transition: `all ${tempoDesign.transitions.fast}`,
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.background = upcomingMeeting()?.isStarting
                ? `${tempoDesign.colors.destructive}15`
                : '#EC489915';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.background = 'transparent';
            }}
          >
            View
          </button>

          {/* Dismiss button */}
          <button
            onClick={handleDismiss}
            aria-label="Dismiss meeting reminder"
            style={{
              display: 'flex',
              'align-items': 'center',
              'justify-content': 'center',
              width: '32px',
              height: '32px',
              padding: '0',
              background: 'transparent',
              color: tempoDesign.colors.mutedForeground,
              border: 'none',
              'border-radius': tempoDesign.radius.md,
              cursor: 'pointer',
              transition: `all ${tempoDesign.transitions.fast}`,
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.background = tempoDesign.colors.secondary;
              e.currentTarget.style.color = tempoDesign.colors.foreground;
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.background = 'transparent';
              e.currentTarget.style.color = tempoDesign.colors.mutedForeground;
            }}
          >
            <X size={16} />
          </button>
        </div>
      </div>

      <style>{`
        @keyframes meetingPulse {
          0%, 100% { opacity: 1; transform: scale(1); }
          50% { opacity: 0.7; transform: scale(1.08); }
        }
      `}</style>
    </Show>
  );
};
