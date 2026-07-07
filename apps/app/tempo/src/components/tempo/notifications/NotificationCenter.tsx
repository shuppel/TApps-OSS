/**
 * Notification Center
 *
 * Slide-out panel showing action items and upcoming cadences.
 * Redesigned for visual polish and consistency with settings/profile sidebars.
 */

import { Component, For, Show, createSignal, createEffect, onCleanup } from 'solid-js';
import {
  X,
  Warning,
  Clock,
  CalendarBlank,
  VideoCamera,
  FileText,
  ListBullets,
  CheckCircle,
  Lightning,
  CaretRight,
} from 'phosphor-solid';
import { tempoDesign } from '../theme/tempo-design';
import { Button } from '../ui/button';
import { threatAggregationService, type Threat } from './services/threat-aggregation.service';
import {
  occurrenceService,
  type CadenceWithOccurrences,
} from '../cadence/services/occurrence.service';
import { formatLocalTime } from '../lib/date-utils';
import { subscribeToTempoSync } from '@shared/sync';

interface NotificationCenterProps {
  isOpen: boolean;
  onClose: () => void;
  onThreatAction?: (threat: Threat, action: string) => void;
  onCadenceClick?: (cadence: CadenceWithOccurrences) => void;
}

export const NotificationCenter: Component<NotificationCenterProps> = (props) => {
  const [threats, setThreats] = createSignal<Threat[]>([]);
  const [upcoming, setUpcoming] = createSignal<CadenceWithOccurrences[]>([]);

  createEffect(() => {
    if (props.isOpen) {
      loadData();
    }
  });

  // Listen for real-time threat state changes from dismiss/snooze/complete actions
  createEffect(() => {
    const handleThreatsChanged = () => {
      if (props.isOpen) {
        void loadData();
      }
    };
    window.addEventListener('taco-threats-changed', handleThreatsChanged);
    onCleanup(() => window.removeEventListener('taco-threats-changed', handleThreatsChanged));
  });

  // Listen for sync updates from other tabs/devices (centralized via StorageEventBus)
  createEffect(() => {
    const isOpen = props.isOpen;
    const unsubscribeSync = subscribeToTempoSync(() => {
      if (isOpen) {
        void loadData();
      }
    });
    onCleanup(() => unsubscribeSync());
  });

  // Handle ESC key to close sidebar
  createEffect(() => {
    if (!props.isOpen) return;

    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        props.onClose();
      }
    };

    window.addEventListener('keydown', handleEscape);
    onCleanup(() => window.removeEventListener('keydown', handleEscape));
  });

  const loadData = async () => {
    const [threatList, upcomingList] = await Promise.all([
      threatAggregationService.getThreats(),
      occurrenceService.getUpcomingCadences(24),
    ]);

    setThreats(threatList);
    setUpcoming(upcomingList);
  };

  const formatTimeUntil = (date: Date) => {
    const diff = date.getTime() - Date.now();
    const minutes = Math.floor(diff / 60000);
    if (minutes < 0) return 'Now';
    if (minutes < 60) return `in ${minutes}m`;
    const hours = Math.floor(minutes / 60);
    return `in ${hours}h ${minutes % 60}m`;
  };

  const getThreatIcon = (threat: Threat) => {
    switch (threat.type) {
      case 'cadence-upcoming':
        return <VideoCamera size={18} weight="fill" />;
      case 'cadence-unlogged':
        return <FileText size={18} weight="fill" />;
      case 'task-overdue':
        return <ListBullets size={18} weight="fill" />;
      default:
        return <Warning size={18} weight="fill" />;
    }
  };

  const getThreatConfig = (level: Threat['level']) => {
    switch (level) {
      case 'critical':
        return {
          color: '#EF4444',
          bg: 'rgba(239, 68, 68, 0.08)',
          borderColor: 'rgba(239, 68, 68, 0.2)',
          gradient:
            'linear-gradient(135deg, rgba(239, 68, 68, 0.12) 0%, rgba(239, 68, 68, 0.04) 100%)',
        };
      case 'warning':
        return {
          color: '#F59E0B',
          bg: 'rgba(245, 158, 11, 0.08)',
          borderColor: 'rgba(245, 158, 11, 0.2)',
          gradient:
            'linear-gradient(135deg, rgba(245, 158, 11, 0.12) 0%, rgba(245, 158, 11, 0.04) 100%)',
        };
      default:
        return {
          color: '#3B82F6',
          bg: 'rgba(59, 130, 246, 0.08)',
          borderColor: 'rgba(59, 130, 246, 0.2)',
          gradient:
            'linear-gradient(135deg, rgba(59, 130, 246, 0.12) 0%, rgba(59, 130, 246, 0.04) 100%)',
        };
    }
  };

  // Section header component - consistent with settings/profile sidebars
  const SectionHeader: Component<{
    icon: Component<{ size?: number; color?: string }>;
    title: string;
    count?: number;
  }> = (sectionProps) => (
    <div
      style={{
        display: 'flex',
        'align-items': 'center',
        'justify-content': 'space-between',
        'margin-bottom': tempoDesign.spacing.md,
        'padding-bottom': tempoDesign.spacing.sm,
        'border-bottom': `1px solid ${tempoDesign.colors.border}`,
      }}
    >
      <div style={{ display: 'flex', 'align-items': 'center', gap: tempoDesign.spacing.sm }}>
        {sectionProps.icon}
        <h3
          style={{
            margin: 0,
            'font-size': tempoDesign.typography.sizes.base,
            'font-weight': tempoDesign.typography.weights.semibold,
            color: tempoDesign.colors.foreground,
            'text-transform': 'uppercase',
            'letter-spacing': '0.05em',
          }}
        >
          {sectionProps.title}
        </h3>
      </div>
      <Show when={typeof sectionProps.count === 'number'}>
        <span
          style={{
            display: 'flex',
            'align-items': 'center',
            'justify-content': 'center',
            'min-width': '24px',
            height: '24px',
            'border-radius': tempoDesign.radius.full,
            background: tempoDesign.colors.primary,
            color: tempoDesign.colors.primaryForeground,
            'font-size': tempoDesign.typography.sizes.xs,
            'font-weight': tempoDesign.typography.weights.semibold,
            padding: `0 ${tempoDesign.spacing.sm}`,
          }}
        >
          {sectionProps.count}
        </span>
      </Show>
    </div>
  );

  const actionableThreats = () => threats().filter((t) => t.level !== 'info');

  return (
    <Show when={props.isOpen}>
      <style>
        {`
          @keyframes slideInFromRight {
            from {
              transform: translateX(100%);
            }
            to {
              transform: translateX(0);
            }
          }
          @keyframes fadeIn {
            from {
              opacity: 0;
            }
            to {
              opacity: 1;
            }
          }
          .notification-threat-card:hover {
            transform: translateY(-1px);
            box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
          }
          .notification-cadence-item:hover {
            background: ${tempoDesign.colors.muted} !important;
          }
        `}
      </style>

      {/* Backdrop */}
      <div
        style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          background: 'rgba(0, 0, 0, 0.5)',
          'z-index': 50,
          animation: 'fadeIn 0.2s ease-out',
        }}
        onClick={() => props.onClose()}
      />

      {/* Panel */}
      <div
        style={{
          position: 'fixed',
          top: 0,
          right: 0,
          bottom: 0,
          width: '100%',
          'max-width': '420px',
          'z-index': 51,
          background: tempoDesign.colors.background,
          'box-shadow': '-4px 0 24px rgba(0, 0, 0, 0.3)',
          animation: 'slideInFromRight 0.3s ease-out',
          display: 'flex',
          'flex-direction': 'column',
          overflow: 'hidden',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div
          style={{
            padding: '20px',
            'border-bottom': `1px solid ${tempoDesign.colors.border}`,
            'flex-shrink': 0,
          }}
        >
          <div
            style={{
              display: 'flex',
              'align-items': 'center',
              'justify-content': 'space-between',
              'margin-bottom': '8px',
            }}
          >
            <h2
              style={{
                margin: 0,
                'font-size': tempoDesign.typography.sizes.xl,
                'font-weight': tempoDesign.typography.weights.semibold,
                color: tempoDesign.colors.foreground,
              }}
            >
              Notifications
            </h2>
            <Button
              variant="ghost"
              size="icon"
              onClick={props.onClose}
              style={{
                height: '32px',
                width: '32px',
                'border-radius': tempoDesign.radius.full,
              }}
            >
              <X size={16} />
            </Button>
          </div>
          <p
            style={{
              margin: 0,
              'font-size': tempoDesign.typography.sizes.sm,
              color: tempoDesign.colors.mutedForeground,
            }}
          >
            Action items and upcoming events
          </p>
        </div>

        {/* Content */}
        <div
          style={{
            flex: 1,
            'overflow-y': 'auto',
            padding: '20px',
            display: 'flex',
            'flex-direction': 'column',
            gap: '28px',
          }}
        >
          {/* Actions Section */}
          <div>
            <SectionHeader
              icon={<Lightning size={18} weight="fill" style={{ color: '#EF4444' }} />}
              title="Actions"
              count={actionableThreats().length > 0 ? actionableThreats().length : undefined}
            />

            <Show
              when={actionableThreats().length > 0}
              fallback={
                <div
                  style={{
                    display: 'flex',
                    'flex-direction': 'column',
                    'align-items': 'center',
                    'justify-content': 'center',
                    padding: '32px 16px',
                    background: `linear-gradient(135deg, ${tempoDesign.colors.card} 0%, ${tempoDesign.colors.muted} 100%)`,
                    'border-radius': tempoDesign.radius.lg,
                    border: `1px solid ${tempoDesign.colors.border}`,
                  }}
                >
                  <CheckCircle
                    size={40}
                    weight="duotone"
                    style={{ color: tempoDesign.colors.frog, 'margin-bottom': '12px' }}
                  />
                  <span
                    style={{
                      'font-size': tempoDesign.typography.sizes.sm,
                      'font-weight': tempoDesign.typography.weights.medium,
                      color: tempoDesign.colors.foreground,
                      'margin-bottom': '4px',
                    }}
                  >
                    All caught up!
                  </span>
                  <span
                    style={{
                      'font-size': tempoDesign.typography.sizes.xs,
                      color: tempoDesign.colors.mutedForeground,
                      'text-align': 'center',
                    }}
                  >
                    No pending actions right now
                  </span>
                </div>
              }
            >
              <div
                style={{ display: 'flex', 'flex-direction': 'column', gap: tempoDesign.spacing.md }}
              >
                <For each={actionableThreats()}>
                  {(threat) => {
                    const config = getThreatConfig(threat.level);
                    return (
                      <div
                        class="notification-threat-card"
                        style={{
                          padding: tempoDesign.spacing.lg,
                          background: config.gradient,
                          'border-radius': tempoDesign.radius.lg,
                          border: `1px solid ${config.borderColor}`,
                          transition: `all ${tempoDesign.transitions.fast}`,
                          cursor: 'default',
                        }}
                      >
                        <div
                          style={{
                            display: 'flex',
                            'align-items': 'flex-start',
                            gap: tempoDesign.spacing.md,
                          }}
                        >
                          {/* Icon container */}
                          <div
                            style={{
                              display: 'flex',
                              'align-items': 'center',
                              'justify-content': 'center',
                              width: '36px',
                              height: '36px',
                              'border-radius': tempoDesign.radius.md,
                              background: config.bg,
                              color: config.color,
                              'flex-shrink': 0,
                            }}
                          >
                            {getThreatIcon(threat)}
                          </div>

                          {/* Content */}
                          <div style={{ flex: 1, 'min-width': 0 }}>
                            <div
                              style={{
                                display: 'flex',
                                'align-items': 'center',
                                gap: tempoDesign.spacing.sm,
                                'margin-bottom': '4px',
                              }}
                            >
                              <span
                                style={{
                                  'font-size': tempoDesign.typography.sizes.sm,
                                  'font-weight': tempoDesign.typography.weights.semibold,
                                  color: tempoDesign.colors.foreground,
                                }}
                              >
                                {threat.title}
                              </span>
                              <Show when={threat.level === 'critical'}>
                                <span
                                  style={{
                                    display: 'inline-flex',
                                    'align-items': 'center',
                                    padding: '2px 6px',
                                    'border-radius': tempoDesign.radius.full,
                                    background: 'rgba(239, 68, 68, 0.15)',
                                    color: '#EF4444',
                                    'font-size': '10px',
                                    'font-weight': tempoDesign.typography.weights.semibold,
                                    'text-transform': 'uppercase',
                                    'letter-spacing': '0.03em',
                                  }}
                                >
                                  Urgent
                                </span>
                              </Show>
                            </div>
                            <p
                              style={{
                                margin: 0,
                                'font-size': tempoDesign.typography.sizes.xs,
                                color: tempoDesign.colors.mutedForeground,
                                'line-height': tempoDesign.typography.lineHeights.normal,
                              }}
                            >
                              {threat.description}
                            </p>
                          </div>
                        </div>

                        {/* Actions */}
                        <Show when={threat.actions.length > 0}>
                          <div
                            style={{
                              display: 'flex',
                              gap: tempoDesign.spacing.sm,
                              'margin-top': tempoDesign.spacing.md,
                              'padding-top': tempoDesign.spacing.md,
                              'border-top': `1px solid ${config.borderColor}`,
                            }}
                          >
                            <For each={threat.actions}>
                              {(action, index) => (
                                <Button
                                  variant={index() === 0 ? 'default' : 'outline'}
                                  size="sm"
                                  onClick={() => props.onThreatAction?.(threat, action.action)}
                                  style={{
                                    'font-size': '11px',
                                    height: '28px',
                                    padding: '0 12px',
                                    ...(index() === 0 && {
                                      background: config.color,
                                    }),
                                  }}
                                >
                                  {action.label}
                                </Button>
                              )}
                            </For>
                          </div>
                        </Show>
                      </div>
                    );
                  }}
                </For>
              </div>
            </Show>
          </div>

          {/* Upcoming Section */}
          <div>
            <SectionHeader
              icon={
                <CalendarBlank
                  size={18}
                  weight="fill"
                  style={{ color: tempoDesign.colors.primary }}
                />
              }
              title="Upcoming"
              count={upcoming().length > 0 ? upcoming().length : undefined}
            />

            <Show
              when={upcoming().length > 0}
              fallback={
                <div
                  style={{
                    display: 'flex',
                    'flex-direction': 'column',
                    'align-items': 'center',
                    'justify-content': 'center',
                    padding: '32px 16px',
                    background: `linear-gradient(135deg, ${tempoDesign.colors.card} 0%, ${tempoDesign.colors.muted} 100%)`,
                    'border-radius': tempoDesign.radius.lg,
                    border: `1px solid ${tempoDesign.colors.border}`,
                  }}
                >
                  <CalendarBlank
                    size={40}
                    weight="duotone"
                    style={{ color: tempoDesign.colors.mutedForeground, 'margin-bottom': '12px' }}
                  />
                  <span
                    style={{
                      'font-size': tempoDesign.typography.sizes.sm,
                      'font-weight': tempoDesign.typography.weights.medium,
                      color: tempoDesign.colors.foreground,
                      'margin-bottom': '4px',
                    }}
                  >
                    No upcoming cadences
                  </span>
                  <span
                    style={{
                      'font-size': tempoDesign.typography.sizes.xs,
                      color: tempoDesign.colors.mutedForeground,
                      'text-align': 'center',
                    }}
                  >
                    Nothing scheduled for the next 24 hours
                  </span>
                </div>
              }
            >
              <div
                style={{
                  display: 'flex',
                  'flex-direction': 'column',
                  'border-radius': tempoDesign.radius.lg,
                  border: `1px solid ${tempoDesign.colors.border}`,
                  overflow: 'hidden',
                  background: tempoDesign.colors.card,
                }}
              >
                <For each={upcoming()}>
                  {(cadence, index) => (
                    <div
                      class="notification-cadence-item"
                      style={{
                        display: 'flex',
                        'align-items': 'center',
                        gap: tempoDesign.spacing.md,
                        padding: tempoDesign.spacing.lg,
                        cursor: 'pointer',
                        transition: `background ${tempoDesign.transitions.fast}`,
                        'border-bottom':
                          index() < upcoming().length - 1
                            ? `1px solid ${tempoDesign.colors.border}`
                            : 'none',
                      }}
                      onClick={() => props.onCadenceClick?.(cadence)}
                    >
                      {/* Time badge */}
                      <div
                        style={{
                          display: 'flex',
                          'flex-direction': 'column',
                          'align-items': 'center',
                          'min-width': '52px',
                          padding: `${tempoDesign.spacing.xs} ${tempoDesign.spacing.sm}`,
                          background: `${tempoDesign.colors.primary}10`,
                          'border-radius': tempoDesign.radius.md,
                        }}
                      >
                        <span
                          style={{
                            'font-size': tempoDesign.typography.sizes.xs,
                            'font-weight': tempoDesign.typography.weights.semibold,
                            color: tempoDesign.colors.primary,
                          }}
                        >
                          {formatLocalTime(cadence.nextOccurrence)}
                        </span>
                      </div>

                      {/* Content */}
                      <div style={{ flex: 1, 'min-width': 0 }}>
                        <div
                          style={{
                            'font-size': tempoDesign.typography.sizes.sm,
                            'font-weight': tempoDesign.typography.weights.medium,
                            color: tempoDesign.colors.foreground,
                            'white-space': 'nowrap',
                            overflow: 'hidden',
                            'text-overflow': 'ellipsis',
                          }}
                        >
                          {cadence.name}
                        </div>
                        <div
                          style={{
                            display: 'flex',
                            'align-items': 'center',
                            gap: tempoDesign.spacing.xs,
                            'margin-top': '2px',
                          }}
                        >
                          <Clock size={12} style={{ color: tempoDesign.colors.mutedForeground }} />
                          <span
                            style={{
                              'font-size': tempoDesign.typography.sizes.xs,
                              color: tempoDesign.colors.mutedForeground,
                            }}
                          >
                            {formatTimeUntil(cadence.nextOccurrence)}
                          </span>
                        </div>
                      </div>

                      {/* Arrow */}
                      <CaretRight
                        size={16}
                        style={{ color: tempoDesign.colors.mutedForeground, 'flex-shrink': 0 }}
                      />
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
            padding: '16px 20px',
            'border-top': `1px solid ${tempoDesign.colors.border}`,
            'flex-shrink': 0,
          }}
        >
          <Button variant="outline" onClick={props.onClose} style={{ width: '100%' }}>
            Close
          </Button>
        </div>
      </div>
    </Show>
  );
};
