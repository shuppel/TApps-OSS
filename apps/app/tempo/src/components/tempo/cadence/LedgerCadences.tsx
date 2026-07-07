/**
 * Ledger Cadences
 *
 * Shows cadences (recurring events) connected to a Ledger entry.
 * Displayed on Person, Organization, and Thing detail pages.
 */

import { Component, For, Show, createSignal, createEffect, onCleanup } from 'solid-js';
import { CalendarBlank, Check, X, ArrowRight, Repeat } from 'phosphor-solid';
import { tempoDesign } from '../theme/tempo-design';
import { occurrenceService, type CadenceWithOccurrences } from './services/occurrence.service';
import { OCCURRENCE_STATUS_CONFIG, type LedgerEntry } from '@shared/core';
import { logger } from '@shared/auth';
import { subscribeToTempoSync } from '@shared/sync';

const log = logger.create('LedgerCadences');

interface AttendanceStats {
  total: number;
  attended: number;
  missed: number;
  rate: number;
}

interface LedgerCadencesProps {
  entryId: string;
  entryName: string;
  onCadenceClick?: (cadence: CadenceWithOccurrences) => void;
}

export const LedgerCadences: Component<LedgerCadencesProps> = (props) => {
  const [cadences, setCadences] = createSignal<CadenceWithOccurrences[]>([]);
  const [loading, setLoading] = createSignal(true);
  const [attendanceStatsMap, setAttendanceStatsMap] = createSignal<Record<string, AttendanceStats>>(
    {}
  );

  createEffect(() => {
    // Explicitly track dependency on entryId for clarity
    const entryId = props.entryId;
    void loadCadences(entryId);
  });

  // Listen for sync updates from other tabs/devices (centralized via StorageEventBus)
  createEffect(() => {
    const entryId = props.entryId;
    const unsubscribeSync = subscribeToTempoSync(() => {
      log.debug('Sync update detected, reloading cadences');
      void loadCadences(entryId);
    });
    onCleanup(() => unsubscribeSync());
  });

  const loadCadences = async (entryId: string) => {
    setLoading(true);
    try {
      const linked = await occurrenceService.getCadencesForEntry(entryId);

      // Enrich with occurrence data
      const enriched: CadenceWithOccurrences[] = await Promise.all(
        linked.map(async (cadence) => {
          const nextOccurrence = occurrenceService.getNextOccurrence(cadence);
          const lastOccurrence = occurrenceService.getLastOccurrence(cadence);

          return {
            ...cadence,
            type: 'event' as const,
            recurrence: cadence.recurrence!,
            eventMeta: cadence.eventMeta || { isVirtual: false },
            nextOccurrence: nextOccurrence || new Date(),
            lastOccurrence,
          };
        })
      );

      setCadences(enriched);

      // Load attendance stats for all cadences
      const statsMap: Record<string, AttendanceStats> = {};
      await Promise.all(
        enriched.map(async (cadence) => {
          statsMap[cadence.id] = await occurrenceService.getAttendanceStats(cadence.id);
        })
      );
      setAttendanceStatsMap(statsMap);
    } catch (error) {
      log.error('Failed to load cadences', error);
    } finally {
      setLoading(false);
    }
  };

  const formatDate = (date: Date) => {
    const now = new Date();
    const tomorrow = new Date(now);
    tomorrow.setDate(tomorrow.getDate() + 1);

    if (date.toDateString() === now.toDateString()) {
      return `Today at ${date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}`;
    }
    if (date.toDateString() === tomorrow.toDateString()) {
      return `Tomorrow at ${date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}`;
    }
    return date.toLocaleDateString([], {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    });
  };

  const formatRecurrence = (cadence: LedgerEntry) => {
    if (!cadence.recurrence) return '';
    const { frequency, daysOfWeek, time } = cadence.recurrence;

    const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const dayStrs = daysOfWeek?.map((d) => days[d]) || [];
    const dayStr =
      dayStrs.length === 0
        ? ''
        : dayStrs.length === 1
          ? dayStrs[0]
          : dayStrs.length === 7
            ? 'every day'
            : dayStrs.join(', ');
    const timeStr = time || '';

    switch (frequency) {
      case 'daily':
        return `Daily${timeStr ? ` at ${timeStr}` : ''}`;
      case 'weekly':
        return `Weekly, ${dayStr}${timeStr ? ` at ${timeStr}` : ''}`;
      case 'biweekly':
        return `Biweekly, ${dayStr}${timeStr ? ` at ${timeStr}` : ''}`;
      case 'monthly':
        return `Monthly${timeStr ? ` at ${timeStr}` : ''}`;
      case 'quarterly':
        return `Quarterly${timeStr ? ` at ${timeStr}` : ''}`;
      default:
        return frequency;
    }
  };

  const getAttendanceStats = (cadenceId: string): AttendanceStats => {
    return attendanceStatsMap()[cadenceId] || { total: 0, attended: 0, missed: 0, rate: 0 };
  };

  const renderAttendanceIndicator = (stats: AttendanceStats) => {
    if (stats.total === 0) return null;

    const rate = Math.round(stats.rate * 100);
    const color = rate >= 80 ? '#10B981' : rate >= 60 ? '#F59E0B' : '#EF4444';

    return (
      <div
        style={{
          display: 'flex',
          'align-items': 'center',
          gap: '4px',
          'font-size': '10px',
          color,
        }}
      >
        <div
          style={{
            width: '40px',
            height: '4px',
            background: tempoDesign.colors.muted,
            'border-radius': '2px',
            overflow: 'hidden',
          }}
        >
          <div
            style={{
              width: `${rate}%`,
              height: '100%',
              background: color,
            }}
          />
        </div>
        <span>{rate}%</span>
      </div>
    );
  };

  return (
    <>
      {/* Loading State */}
      <Show when={loading()}>
        <div
          style={{
            padding: tempoDesign.spacing.lg,
            color: tempoDesign.colors.mutedForeground,
            'font-size': tempoDesign.typography.sizes.sm,
            'text-align': 'center',
          }}
        >
          Loading cadences...
        </div>
      </Show>

      {/* Empty State - Don't show section if no cadences after loading */}
      <Show when={!loading() && cadences().length === 0}>{null}</Show>

      {/* Cadences List - Show when loaded and has cadences */}
      <Show when={!loading() && cadences().length > 0}>
        <div
          style={{
            background: tempoDesign.colors.card,
            'border-radius': tempoDesign.radius.lg,
            border: `1px solid ${tempoDesign.colors.cardBorder}`,
            overflow: 'hidden',
          }}
        >
          {/* Header */}
          <div
            style={{
              display: 'flex',
              'align-items': 'center',
              gap: tempoDesign.spacing.sm,
              padding: tempoDesign.spacing.md,
              'border-bottom': `1px solid ${tempoDesign.colors.border}`,
            }}
          >
            <Repeat size={16} style={{ color: tempoDesign.colors.primary }} />
            <span
              style={{
                'font-size': tempoDesign.typography.sizes.sm,
                'font-weight': tempoDesign.typography.weights.medium,
                color: tempoDesign.colors.foreground,
              }}
            >
              Cadences with {props.entryName}
            </span>
            <span
              style={{
                'margin-left': 'auto',
                'font-size': tempoDesign.typography.sizes.xs,
                color: tempoDesign.colors.mutedForeground,
              }}
            >
              {cadences().length}
            </span>
          </div>

          {/* Cadence list */}
          <div style={{ padding: tempoDesign.spacing.sm }}>
            <For each={cadences()}>
              {(cadence) => {
                const stats = getAttendanceStats(cadence.id);

                return (
                  <div
                    style={{
                      display: 'flex',
                      'flex-direction': 'column',
                      gap: tempoDesign.spacing.xs,
                      padding: tempoDesign.spacing.sm,
                      'border-radius': tempoDesign.radius.sm,
                      cursor: 'pointer',
                      transition: `background ${tempoDesign.transitions.fast}`,
                    }}
                    onClick={() => props.onCadenceClick?.(cadence)}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.background = tempoDesign.colors.muted;
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.background = 'transparent';
                    }}
                  >
                    {/* Name and recurrence */}
                    <div
                      style={{
                        display: 'flex',
                        'align-items': 'center',
                        gap: tempoDesign.spacing.sm,
                      }}
                    >
                      <CalendarBlank
                        size={14}
                        weight="fill"
                        style={{ color: tempoDesign.colors.primary }}
                      />
                      <span
                        style={{
                          'font-size': tempoDesign.typography.sizes.sm,
                          'font-weight': tempoDesign.typography.weights.medium,
                          color: tempoDesign.colors.foreground,
                          flex: '1',
                        }}
                      >
                        {cadence.name}
                      </span>
                      {renderAttendanceIndicator(stats)}
                    </div>

                    {/* Recurrence pattern */}
                    <div
                      style={{
                        display: 'flex',
                        'align-items': 'center',
                        gap: tempoDesign.spacing.xs,
                        'padding-left': '22px',
                        'font-size': '11px',
                        color: tempoDesign.colors.mutedForeground,
                      }}
                    >
                      <Repeat size={10} />
                      <span>{formatRecurrence(cadence)}</span>
                    </div>

                    {/* Next and last occurrence */}
                    <div
                      style={{
                        display: 'flex',
                        'align-items': 'center',
                        'justify-content': 'space-between',
                        'padding-left': '22px',
                        'font-size': '11px',
                      }}
                    >
                      <div
                        style={{
                          display: 'flex',
                          'align-items': 'center',
                          gap: '4px',
                          color: tempoDesign.colors.primary,
                        }}
                      >
                        <ArrowRight size={10} />
                        <span>Next: {formatDate(cadence.nextOccurrence)}</span>
                      </div>

                      <Show when={cadence.lastOccurrence}>
                        {(last) => (
                          <div
                            style={{
                              display: 'flex',
                              'align-items': 'center',
                              gap: '4px',
                              color: OCCURRENCE_STATUS_CONFIG[last().status].color,
                            }}
                          >
                            <Show when={last().status === 'attended'} fallback={<X size={10} />}>
                              <Check size={10} />
                            </Show>
                            <span>
                              {new Date(last().date).toLocaleDateString([], {
                                month: 'short',
                                day: 'numeric',
                              })}
                            </span>
                          </div>
                        )}
                      </Show>
                    </div>
                  </div>
                );
              }}
            </For>
          </div>
        </div>
      </Show>
    </>
  );
};
