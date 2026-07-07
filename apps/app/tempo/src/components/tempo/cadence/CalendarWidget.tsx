/**
 * Calendar Widget - S-Tier Design
 *
 * A stunning vertical timeline showing today's schedule.
 * The current time pulses gently, events glow on approach.
 * Hover reveals a cinematic zoom popover.
 *
 * Design Philosophy:
 * - Time flows visually downward
 * - Current moment is the hero
 * - Events have presence without clutter
 * - Zoom is theatrical, not clinical
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Component, For, Show, createMemo, createSignal, onMount, onCleanup } from 'solid-js';
import { Clock, VideoCamera } from 'phosphor-solid';
import { Portal } from 'solid-js/web';
import { tempoDesign } from '../theme/tempo-design';
import { occurrenceService, type CadenceWithOccurrences } from './services/occurrence.service';
import { subscribeToTempoSync } from '@shared/sync';

interface CalendarWidgetProps {
  onCadenceClick?: (cadence: CadenceWithOccurrences) => void;
  onCreateCadence?: () => void;
  compact?: boolean;
}

const ZOOM_WINDOW_MINUTES = 90;
const TIMELINE_HOURS = 24;

export const CalendarWidget: Component<CalendarWidgetProps> = (props) => {
  const [currentTime, setCurrentTime] = createSignal(new Date());
  const [cadences, setCadences] = createSignal<CadenceWithOccurrences[]>([]);
  const [hoverInfo, setHoverInfo] = createSignal<{
    centerHour: number;
    popoverX: number;
    popoverY: number;
  } | null>(null);
  let timelineRef: HTMLDivElement | undefined;
  let hideTimeout: ReturnType<typeof setTimeout> | undefined;

  onMount(() => {
    const interval = setInterval(() => setCurrentTime(new Date()), 60000);
    loadCadences();

    // Listen for sync updates from other tabs/devices (centralized via StorageEventBus)
    const unsubscribeSync = subscribeToTempoSync(() => {
      void loadCadences();
    });

    onCleanup(() => {
      clearInterval(interval);
      unsubscribeSync();
      if (hideTimeout) clearTimeout(hideTimeout);
    });
  });

  const loadCadences = async () => {
    const todaysCadences = await occurrenceService.getTodaysCadences();
    setCadences(todaysCadences);
  };

  // Time calculations
  const currentHourDecimal = () => {
    const now = currentTime();
    return now.getHours() + now.getMinutes() / 60;
  };

  const currentTimePosition = () => (currentHourDecimal() / TIMELINE_HOURS) * 100;

  const formatCurrentTime = () => {
    return currentTime().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  };

  const formatHour = (hour: number) => {
    if (hour === 0 || hour === 24) return '12a';
    if (hour === 12) return '12p';
    return hour > 12 ? `${hour - 12}p` : `${hour}a`;
  };

  const formatHourMinute = (decimalHour: number) => {
    const hours = Math.floor(decimalHour);
    const minutes = Math.round((decimalHour - hours) * 60);
    const period = hours >= 12 ? 'PM' : 'AM';
    const displayHour = hours === 0 ? 12 : hours > 12 ? hours - 12 : hours;
    return `${displayHour}:${minutes.toString().padStart(2, '0')} ${period}`;
  };

  // Cadence positioning
  const getCadencePosition = (cadence: CadenceWithOccurrences) => {
    const hour = cadence.nextOccurrence.getHours() + cadence.nextOccurrence.getMinutes() / 60;
    const duration = cadence.eventMeta?.durationMinutes || 30;
    const durationHours = duration / 60;
    const top = (hour / TIMELINE_HOURS) * 100;
    const height = Math.max((durationHours / TIMELINE_HOURS) * 100, 2);
    return { top: `${Math.max(0, top)}%`, height: `${Math.min(100 - top, height)}%` };
  };

  // Event status helpers
  const isUpcoming = (cadence: CadenceWithOccurrences) => cadence.nextOccurrence > currentTime();

  const isHappeningNow = (cadence: CadenceWithOccurrences) => {
    const now = currentTime();
    const start = cadence.nextOccurrence;
    const duration = cadence.eventMeta?.durationMinutes || 30;
    const end = new Date(start.getTime() + duration * 60000);
    return now >= start && now <= end;
  };

  const getMinutesUntil = (cadence: CadenceWithOccurrences) => {
    return Math.floor((cadence.nextOccurrence.getTime() - currentTime().getTime()) / 60000);
  };

  // Hover/zoom functionality
  const handleTimelineMouseMove = (e: MouseEvent) => {
    if (!timelineRef) return;
    if (hideTimeout) {
      clearTimeout(hideTimeout);
      hideTimeout = undefined;
    }

    const rect = timelineRef.getBoundingClientRect();
    const mouseY = e.clientY - rect.top;
    const percentage = mouseY / rect.height;
    const hoveredHour = percentage * TIMELINE_HOURS;

    const zoomWindowHours = ZOOM_WINDOW_MINUTES / 60;
    const clampedHour = Math.max(
      zoomWindowHours / 2,
      Math.min(TIMELINE_HOURS - zoomWindowHours / 2, hoveredHour)
    );

    const popoverX = rect.left - 290;
    const popoverY = Math.max(50, Math.min(window.innerHeight - 300, e.clientY - 120));

    setHoverInfo({
      centerHour: clampedHour,
      popoverX: Math.max(10, popoverX),
      popoverY,
    });
  };

  const handleTimelineMouseLeave = () => {
    hideTimeout = setTimeout(() => setHoverInfo(null), 150);
  };

  const handlePopoverMouseEnter = () => {
    if (hideTimeout) {
      clearTimeout(hideTimeout);
      hideTimeout = undefined;
    }
  };

  const handlePopoverMouseLeave = () => setHoverInfo(null);

  // Zoom calculations
  const zoomTimeRange = createMemo(() => {
    const info = hoverInfo();
    if (!info) return null;
    const zoomWindowHours = ZOOM_WINDOW_MINUTES / 60;
    return {
      start: info.centerHour - zoomWindowHours / 2,
      end: info.centerHour + zoomWindowHours / 2,
    };
  });

  const getZoomedCadencePosition = (cadence: CadenceWithOccurrences, centerHour: number) => {
    const zoomWindowHours = ZOOM_WINDOW_MINUTES / 60;
    const zoomStart = centerHour - zoomWindowHours / 2;
    const zoomEnd = centerHour + zoomWindowHours / 2;

    const cadenceHour =
      cadence.nextOccurrence.getHours() + cadence.nextOccurrence.getMinutes() / 60;
    const duration = cadence.eventMeta?.durationMinutes || 30;
    const durationHours = duration / 60;
    const cadenceEnd = cadenceHour + durationHours;

    if (cadenceEnd < zoomStart || cadenceHour > zoomEnd) return null;

    const visibleStart = Math.max(cadenceHour, zoomStart);
    const visibleEnd = Math.min(cadenceEnd, zoomEnd);
    const top = ((visibleStart - zoomStart) / zoomWindowHours) * 100;
    const height = ((visibleEnd - visibleStart) / zoomWindowHours) * 100;

    return { top: `${top}%`, height: `${Math.max(height, 10)}%` };
  };

  const zoomedCadences = createMemo(() => {
    const info = hoverInfo();
    if (!info) return [];
    return cadences()
      .map((cadence) => ({
        cadence,
        position: getZoomedCadencePosition(cadence, info.centerHour),
      }))
      .filter((item) => item.position !== null);
  });

  const currentTimeInZoom = createMemo(() => {
    const range = zoomTimeRange();
    if (!range) return null;
    const current = currentHourDecimal();
    if (current < range.start || current > range.end) return null;
    const zoomWindowHours = ZOOM_WINDOW_MINUTES / 60;
    return ((current - range.start) / zoomWindowHours) * 100;
  });

  // Hour markers for main timeline
  const hourMarkers = [0, 6, 12, 18, 24];

  return (
    <div
      style={{
        background: tempoDesign.colors.card,
        'border-radius': '16px',
        border: `1px solid ${tempoDesign.colors.border}`,
        height: props.compact ? '300px' : '420px',
        display: 'flex',
        'flex-direction': 'column',
        overflow: 'hidden',
      }}
    >
      {/* Header */}
      <div
        style={{
          display: 'flex',
          'align-items': 'center',
          'justify-content': 'space-between',
          padding: '16px 20px',
          'border-bottom': `1px solid ${tempoDesign.colors.border}`,
        }}
      >
        <span
          style={{
            'font-size': '11px',
            'font-weight': '600',
            'letter-spacing': '0.05em',
            'text-transform': 'uppercase',
            color: tempoDesign.colors.mutedForeground,
          }}
        >
          Today
        </span>
        <div
          style={{
            display: 'flex',
            'align-items': 'center',
            gap: '6px',
          }}
        >
          <div
            style={{
              width: '8px',
              height: '8px',
              'border-radius': '50%',
              background: tempoDesign.colors.primary,
              animation: 'pulse 2s ease-in-out infinite',
            }}
          />
          <span
            style={{
              'font-size': '13px',
              'font-weight': '600',
              'font-family': tempoDesign.typography.monoFamily,
              color: tempoDesign.colors.foreground,
            }}
          >
            {formatCurrentTime()}
          </span>
        </div>
      </div>

      {/* Timeline Container */}
      <div
        ref={timelineRef}
        style={{
          flex: 1,
          display: 'flex',
          padding: '16px 20px',
          cursor: 'crosshair',
          position: 'relative',
        }}
        onMouseMove={handleTimelineMouseMove}
        onMouseLeave={handleTimelineMouseLeave}
      >
        {/* Hour Labels */}
        <div
          style={{
            width: '32px',
            position: 'relative',
            'flex-shrink': 0,
          }}
        >
          <For each={hourMarkers}>
            {(hour) => (
              <span
                style={{
                  position: 'absolute',
                  top: `${(hour / TIMELINE_HOURS) * 100}%`,
                  transform: 'translateY(-50%)',
                  'font-size': '10px',
                  'font-family': tempoDesign.typography.monoFamily,
                  'font-weight': hour % 12 === 0 ? '600' : '400',
                  color:
                    hour % 12 === 0
                      ? tempoDesign.colors.foreground
                      : tempoDesign.colors.mutedForeground,
                }}
              >
                {formatHour(hour)}
              </span>
            )}
          </For>
        </div>

        {/* Timeline Track */}
        <div
          style={{
            flex: 1,
            position: 'relative',
            background: tempoDesign.colors.secondary,
            'border-radius': '8px',
            'margin-left': '12px',
            overflow: 'hidden',
          }}
        >
          {/* Subtle hour grid */}
          <For each={[6, 12, 18]}>
            {(hour) => (
              <div
                style={{
                  position: 'absolute',
                  left: 0,
                  right: 0,
                  top: `${(hour / TIMELINE_HOURS) * 100}%`,
                  height: '1px',
                  background:
                    hour === 12 ? tempoDesign.colors.border : `${tempoDesign.colors.border}50`,
                }}
              />
            )}
          </For>

          {/* Hover zone indicator */}
          <Show when={hoverInfo()}>
            {(() => {
              const zoomWindowHours = ZOOM_WINDOW_MINUTES / 60;
              const startHour = hoverInfo()!.centerHour - zoomWindowHours / 2;
              const topPercent = (startHour / TIMELINE_HOURS) * 100;
              const heightPercent = (zoomWindowHours / TIMELINE_HOURS) * 100;

              return (
                <div
                  style={{
                    position: 'absolute',
                    left: 0,
                    right: 0,
                    top: `${topPercent}%`,
                    height: `${heightPercent}%`,
                    background: `${tempoDesign.colors.primary}08`,
                    border: `1px solid ${tempoDesign.colors.primary}30`,
                    'border-radius': '4px',
                    'pointer-events': 'none',
                    'z-index': 5,
                  }}
                />
              );
            })()}
          </Show>

          {/* Current time indicator */}
          <div
            style={{
              position: 'absolute',
              left: 0,
              right: 0,
              top: `${currentTimePosition()}%`,
              height: '2px',
              background: tempoDesign.colors.primary,
              'z-index': 20,
              'box-shadow': `0 0 8px ${tempoDesign.colors.primary}60`,
            }}
          >
            <div
              style={{
                position: 'absolute',
                left: '-5px',
                top: '-4px',
                width: '10px',
                height: '10px',
                'border-radius': '50%',
                background: tempoDesign.colors.primary,
                'box-shadow': `0 0 12px ${tempoDesign.colors.primary}`,
              }}
            />
          </div>

          {/* Cadence blocks */}
          <For each={cadences()}>
            {(cadence) => {
              const position = getCadencePosition(cadence);
              const happening = isHappeningNow(cadence);
              const upcoming = isUpcoming(cadence);
              const minutesUntil = getMinutesUntil(cadence);
              const isImminent = upcoming && minutesUntil <= 15 && minutesUntil > 0;
              const hasLink = !!cadence.eventMeta?.virtualLink;

              return (
                <div
                  style={{
                    position: 'absolute',
                    left: '8px',
                    right: '8px',
                    top: position.top,
                    height: position.height,
                    'min-height': '20px',
                    background: happening
                      ? `${tempoDesign.colors.primary}40`
                      : isImminent
                        ? `${tempoDesign.colors.amber[600]}25`
                        : upcoming
                          ? `${tempoDesign.colors.primary}20`
                          : `${tempoDesign.colors.primary}10`,
                    'border-left': `3px solid ${happening ? tempoDesign.colors.primary : isImminent ? tempoDesign.colors.amber[600] : tempoDesign.colors.primary}`,
                    'border-radius': '4px',
                    padding: '4px 8px',
                    cursor: 'pointer',
                    overflow: 'hidden',
                    transition: 'all 0.15s ease',
                    'z-index': happening ? 15 : 10,
                    ...(happening && {
                      'box-shadow': `0 0 12px ${tempoDesign.colors.primary}30`,
                    }),
                  }}
                  onClick={(e) => {
                    e.stopPropagation();
                    props.onCadenceClick?.(cadence);
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.background = `${tempoDesign.colors.primary}35`;
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.background = happening
                      ? `${tempoDesign.colors.primary}40`
                      : isImminent
                        ? `${tempoDesign.colors.amber[600]}25`
                        : upcoming
                          ? `${tempoDesign.colors.primary}20`
                          : `${tempoDesign.colors.primary}10`;
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      'align-items': 'center',
                      gap: '4px',
                    }}
                  >
                    <Show when={hasLink}>
                      <VideoCamera
                        size={10}
                        weight="fill"
                        color={
                          happening
                            ? tempoDesign.colors.primary
                            : tempoDesign.colors.mutedForeground
                        }
                      />
                    </Show>
                    <span
                      style={{
                        'font-size': '10px',
                        'font-weight': '500',
                        color: tempoDesign.colors.foreground,
                        'white-space': 'nowrap',
                        overflow: 'hidden',
                        'text-overflow': 'ellipsis',
                      }}
                    >
                      {cadence.name}
                    </span>
                  </div>
                </div>
              );
            }}
          </For>

          {/* Empty state */}
          <Show when={cadences().length === 0}>
            <div
              style={{
                position: 'absolute',
                inset: 0,
                display: 'flex',
                'flex-direction': 'column',
                'align-items': 'center',
                'justify-content': 'center',
                color: tempoDesign.colors.mutedForeground,
                'font-size': '12px',
                gap: '8px',
              }}
            >
              <Clock size={20} weight="light" />
              <span>No events today</span>
            </div>
          </Show>
        </div>
      </div>

      {/* Zoom Popover */}
      <Show when={hoverInfo()}>
        <Portal>
          <div
            style={{
              position: 'fixed',
              left: `${hoverInfo()!.popoverX}px`,
              top: `${hoverInfo()!.popoverY}px`,
              'z-index': 9999,
              background: tempoDesign.colors.card,
              'border-radius': '16px',
              border: `1px solid ${tempoDesign.colors.border}`,
              width: '280px',
              'box-shadow': `0 20px 60px rgba(0, 0, 0, 0.4), 0 0 0 1px ${tempoDesign.colors.border}`,
              overflow: 'hidden',
            }}
            onMouseEnter={handlePopoverMouseEnter}
            onMouseLeave={handlePopoverMouseLeave}
          >
            {/* Popover Header */}
            <div
              style={{
                display: 'flex',
                'align-items': 'center',
                'justify-content': 'space-between',
                padding: '14px 18px',
                'border-bottom': `1px solid ${tempoDesign.colors.border}`,
                background: tempoDesign.colors.secondary,
              }}
            >
              <span
                style={{
                  'font-size': '12px',
                  'font-weight': '600',
                  'font-family': tempoDesign.typography.monoFamily,
                  color: tempoDesign.colors.foreground,
                }}
              >
                {formatHourMinute(zoomTimeRange()!.start)}
              </span>
              <div
                style={{
                  height: '1px',
                  flex: 1,
                  margin: '0 12px',
                  background: `linear-gradient(90deg, transparent, ${tempoDesign.colors.border}, transparent)`,
                }}
              />
              <span
                style={{
                  'font-size': '12px',
                  'font-weight': '600',
                  'font-family': tempoDesign.typography.monoFamily,
                  color: tempoDesign.colors.foreground,
                }}
              >
                {formatHourMinute(zoomTimeRange()!.end)}
              </span>
            </div>

            {/* Zoomed Timeline */}
            <div
              style={{
                position: 'relative',
                height: '220px',
                padding: '12px 16px',
              }}
            >
              <div
                style={{
                  position: 'relative',
                  height: '100%',
                  background: tempoDesign.colors.secondary,
                  'border-radius': '8px',
                  overflow: 'hidden',
                }}
              >
                {/* Current time in zoom */}
                <Show when={currentTimeInZoom() !== null}>
                  <div
                    style={{
                      position: 'absolute',
                      left: 0,
                      right: 0,
                      top: `${currentTimeInZoom()}%`,
                      height: '2px',
                      background: tempoDesign.colors.primary,
                      'z-index': 20,
                    }}
                  >
                    <div
                      style={{
                        position: 'absolute',
                        left: '-4px',
                        top: '-3px',
                        width: '8px',
                        height: '8px',
                        'border-radius': '50%',
                        background: tempoDesign.colors.primary,
                        'box-shadow': `0 0 10px ${tempoDesign.colors.primary}`,
                      }}
                    />
                    <span
                      style={{
                        position: 'absolute',
                        right: '8px',
                        top: '-8px',
                        'font-size': '10px',
                        'font-weight': '600',
                        'font-family': tempoDesign.typography.monoFamily,
                        color: tempoDesign.colors.primary,
                        background: tempoDesign.colors.card,
                        padding: '2px 6px',
                        'border-radius': '4px',
                      }}
                    >
                      Now
                    </span>
                  </div>
                </Show>

                {/* Zoomed cadence blocks */}
                <For each={zoomedCadences()}>
                  {({ cadence, position }) => {
                    const happening = isHappeningNow(cadence);
                    const upcoming = isUpcoming(cadence);
                    const hasLink = !!cadence.eventMeta?.virtualLink;
                    const duration = cadence.eventMeta?.durationMinutes || 30;

                    return (
                      <div
                        style={{
                          position: 'absolute',
                          left: '8px',
                          right: '8px',
                          top: position!.top,
                          height: position!.height,
                          'min-height': '40px',
                          background: happening
                            ? `${tempoDesign.colors.primary}35`
                            : upcoming
                              ? `${tempoDesign.colors.primary}20`
                              : `${tempoDesign.colors.primary}10`,
                          'border-left': `3px solid ${tempoDesign.colors.primary}`,
                          'border-radius': '6px',
                          padding: '8px 12px',
                          cursor: 'pointer',
                          display: 'flex',
                          'flex-direction': 'column',
                          'justify-content': 'center',
                          gap: '4px',
                          transition: 'all 0.15s ease',
                          ...(happening && {
                            'box-shadow': `0 0 16px ${tempoDesign.colors.primary}25`,
                          }),
                        }}
                        onClick={() => props.onCadenceClick?.(cadence)}
                        onMouseEnter={(e) => {
                          e.currentTarget.style.background = `${tempoDesign.colors.primary}40`;
                        }}
                        onMouseLeave={(e) => {
                          e.currentTarget.style.background = happening
                            ? `${tempoDesign.colors.primary}35`
                            : upcoming
                              ? `${tempoDesign.colors.primary}20`
                              : `${tempoDesign.colors.primary}10`;
                        }}
                      >
                        <div
                          style={{
                            display: 'flex',
                            'align-items': 'center',
                            gap: '6px',
                          }}
                        >
                          <span
                            style={{
                              'font-size': '12px',
                              'font-weight': '600',
                              color: tempoDesign.colors.foreground,
                              'white-space': 'nowrap',
                              overflow: 'hidden',
                              'text-overflow': 'ellipsis',
                              flex: 1,
                            }}
                          >
                            {cadence.name}
                          </span>
                          <Show when={hasLink}>
                            <div
                              style={{
                                display: 'flex',
                                'align-items': 'center',
                                gap: '4px',
                                padding: '2px 6px',
                                background: `${tempoDesign.colors.primary}20`,
                                'border-radius': '4px',
                              }}
                            >
                              <VideoCamera size={10} color={tempoDesign.colors.primary} />
                            </div>
                          </Show>
                        </div>
                        <div
                          style={{
                            display: 'flex',
                            'align-items': 'center',
                            gap: '8px',
                            'font-size': '11px',
                            color: tempoDesign.colors.mutedForeground,
                          }}
                        >
                          <span style={{ 'font-family': tempoDesign.typography.monoFamily }}>
                            {cadence.nextOccurrence.toLocaleTimeString([], {
                              hour: 'numeric',
                              minute: '2-digit',
                            })}
                          </span>
                          <span style={{ opacity: 0.5 }}>|</span>
                          <span>{duration}m</span>
                          <Show when={happening}>
                            <span
                              style={{
                                color: tempoDesign.colors.primary,
                                'font-weight': '600',
                              }}
                            >
                              NOW
                            </span>
                          </Show>
                        </div>
                      </div>
                    );
                  }}
                </For>

                {/* Empty zoom state */}
                <Show when={zoomedCadences().length === 0}>
                  <div
                    style={{
                      position: 'absolute',
                      inset: 0,
                      display: 'flex',
                      'align-items': 'center',
                      'justify-content': 'center',
                      color: tempoDesign.colors.mutedForeground,
                      'font-size': '12px',
                    }}
                  >
                    Clear schedule
                  </div>
                </Show>
              </div>
            </div>
          </div>
        </Portal>
      </Show>

      {/* Keyframe for pulse animation */}
      <style>{`
        @keyframes pulse {
          0%, 100% { opacity: 1; transform: scale(1); }
          50% { opacity: 0.6; transform: scale(1.1); }
        }
      `}</style>
    </div>
  );
};
