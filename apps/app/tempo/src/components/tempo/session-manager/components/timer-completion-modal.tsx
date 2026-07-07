import { Component, Show, For, createEffect, createSignal } from 'solid-js';
import { Portal } from 'solid-js/web';
import { CheckCircle, Trophy, Sparkle, Timer, Checks } from 'phosphor-solid';
import { Button } from '../../ui/button';
import { Card, CardContent } from '../../ui/card';
import { RichText } from '../../shared/components/RichText';
import { tempoDesign } from '../../theme/tempo-design';
import type { CompletedTaskInfo, CompletionMetrics } from '../hooks/useSessionReducer';

interface TimerCompletionModalProps {
  isOpen: boolean;
  title: string;
  storyTitle?: string;
  completedTasks?: CompletedTaskInfo[];
  metrics?: CompletionMetrics;
  actionLabel?: string;
  onAction?: () => void;
  onClose: () => void;
  variant?: 'success' | 'default';
}

export const TimerCompletionModal: Component<TimerCompletionModalProps> = (props) => {
  const [isAnimating, setIsAnimating] = createSignal(false);

  createEffect(() => {
    if (props.isOpen) {
      setIsAnimating(true);
      const timer = setTimeout(() => setIsAnimating(false), 1000);
      return () => clearTimeout(timer);
    }
  });

  const handleAction = () => {
    props.onAction?.();
  };

  const getIconColor = () => {
    return props.variant === 'success' ? tempoDesign.colors.frog : tempoDesign.colors.primary;
  };

  const getAccentGradient = () => {
    return props.variant === 'success'
      ? `linear-gradient(135deg, ${tempoDesign.colors.frog} 0%, #00D084 100%)`
      : `linear-gradient(135deg, ${tempoDesign.colors.primary} 0%, ${tempoDesign.colors.primaryHover} 100%)`;
  };

  const formatDuration = (minutes: number) => {
    if (minutes < 60) return `${minutes}m`;
    const hrs = Math.floor(minutes / 60);
    const mins = minutes % 60;
    return mins > 0 ? `${hrs}h ${mins}m` : `${hrs}h`;
  };

  const getDurationDiff = () => {
    if (!props.metrics?.actualDuration || !props.metrics?.plannedDuration) return null;
    const diff = props.metrics.actualDuration - props.metrics.plannedDuration;
    if (Math.abs(diff) < 1) return null;
    return diff > 0 ? `+${diff}m` : `${diff}m`;
  };

  return (
    <Show when={props.isOpen}>
      <Portal>
        <div
          style={{
            position: 'fixed',
            inset: '0',
            background: 'rgba(0, 0, 0, 0.75)',
            'backdrop-filter': 'blur(8px)',
            '-webkit-backdrop-filter': 'blur(8px)',
            'z-index': 9999,
            display: 'flex',
            'align-items': 'center',
            'justify-content': 'center',
            animation: 'fadeIn 0.3s cubic-bezier(0.16, 1, 0.3, 1)',
          }}
        >
          <div
            style={{
              width: '100%',
              'max-width': '480px',
              margin: '0 24px',
              animation: 'modalSlideIn 0.4s cubic-bezier(0.16, 1, 0.3, 1)',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <Card
              style={{
                border: `2px solid ${props.variant === 'success' ? tempoDesign.colors.frog : tempoDesign.colors.primary}40`,
                'box-shadow': `0 20px 60px rgba(0, 0, 0, 0.5), 0 0 0 1px ${props.variant === 'success' ? tempoDesign.colors.frog : tempoDesign.colors.primary}20`,
                position: 'relative',
                background: tempoDesign.colors.card,
              }}
            >
              {/* Decorative gradient bar */}
              <div
                style={{
                  position: 'absolute',
                  top: 0,
                  left: 0,
                  right: 0,
                  height: '4px',
                  background: getAccentGradient(),
                  'z-index': 1,
                }}
              />

              <CardContent
                style={{
                  padding: '32px 32px 36px',
                  display: 'flex',
                  'flex-direction': 'column',
                  'align-items': 'center',
                  'text-align': 'center',
                }}
              >
                {/* Icon */}
                <div
                  style={{
                    position: 'relative',
                    width: '72px',
                    height: '72px',
                    'margin-bottom': '20px',
                  }}
                >
                  <div
                    style={{
                      position: 'absolute',
                      inset: '-6px',
                      'border-radius': tempoDesign.radius.full,
                      background: getAccentGradient(),
                      opacity: 0.2,
                      animation: isAnimating() ? 'pulse 0.6s ease-out' : 'none',
                    }}
                  />
                  <div
                    style={{
                      position: 'relative',
                      width: '100%',
                      height: '100%',
                      'border-radius': tempoDesign.radius.full,
                      background: getAccentGradient(),
                      display: 'flex',
                      'align-items': 'center',
                      'justify-content': 'center',
                      'box-shadow': `0 6px 20px ${getIconColor()}40`,
                      animation: isAnimating()
                        ? 'scaleIn 0.5s cubic-bezier(0.16, 1, 0.3, 1)'
                        : 'none',
                    }}
                  >
                    <Show
                      when={props.variant === 'success'}
                      fallback={<CheckCircle size={36} weight="fill" color="white" />}
                    >
                      <Trophy size={36} weight="fill" color="white" />
                    </Show>
                  </div>
                  <Show when={props.variant === 'success'}>
                    <Sparkle
                      size={16}
                      weight="fill"
                      color={tempoDesign.colors.frog}
                      style={{
                        position: 'absolute',
                        top: '-2px',
                        right: '6px',
                        animation: isAnimating() ? 'sparkle 0.8s ease-out' : 'none',
                      }}
                    />
                  </Show>
                </div>

                {/* Title */}
                <h2
                  style={{
                    margin: '0 0 8px 0',
                    'font-size': tempoDesign.typography.sizes.xl,
                    'font-weight': tempoDesign.typography.weights.bold,
                    color: tempoDesign.colors.foreground,
                    'line-height': tempoDesign.typography.lineHeights.tight,
                    'letter-spacing': '-0.025em',
                  }}
                >
                  {props.title}
                </h2>

                {/* Story title with RichText */}
                <Show when={props.storyTitle}>
                  <div
                    style={{
                      margin: '0 0 16px 0',
                      'font-size': tempoDesign.typography.sizes.base,
                      color: tempoDesign.colors.mutedForeground,
                    }}
                  >
                    <RichText content={props.storyTitle!} />
                  </div>
                </Show>

                {/* Metrics row */}
                <Show when={props.metrics}>
                  <div
                    style={{
                      display: 'flex',
                      gap: '24px',
                      'margin-bottom': '16px',
                      padding: '12px 20px',
                      background: tempoDesign.colors.secondary,
                      'border-radius': tempoDesign.radius.md,
                      border: `1px solid ${tempoDesign.colors.border}`,
                    }}
                  >
                    {/* Duration metric */}
                    <div
                      style={{
                        display: 'flex',
                        'align-items': 'center',
                        gap: '8px',
                      }}
                    >
                      <Timer size={18} color={tempoDesign.colors.primary} />
                      <span
                        style={{
                          'font-size': tempoDesign.typography.sizes.sm,
                          color: tempoDesign.colors.foreground,
                          'font-weight': tempoDesign.typography.weights.medium,
                        }}
                      >
                        {formatDuration(
                          props.metrics!.actualDuration || props.metrics!.plannedDuration
                        )}
                      </span>
                      <Show when={getDurationDiff()}>
                        <span
                          style={{
                            'font-size': tempoDesign.typography.sizes.xs,
                            color: getDurationDiff()!.startsWith('+')
                              ? tempoDesign.colors.warning
                              : tempoDesign.colors.frog,
                          }}
                        >
                          ({getDurationDiff()})
                        </span>
                      </Show>
                    </div>

                    {/* Tasks metric */}
                    <Show when={props.metrics!.totalTasks > 0}>
                      <div
                        style={{
                          display: 'flex',
                          'align-items': 'center',
                          gap: '8px',
                        }}
                      >
                        <Checks size={18} color={tempoDesign.colors.frog} />
                        <span
                          style={{
                            'font-size': tempoDesign.typography.sizes.sm,
                            color: tempoDesign.colors.foreground,
                            'font-weight': tempoDesign.typography.weights.medium,
                          }}
                        >
                          {props.metrics!.tasksCompleted}/{props.metrics!.totalTasks}
                        </span>
                      </div>
                    </Show>
                  </div>
                </Show>

                {/* Completed tasks list */}
                <Show when={props.completedTasks && props.completedTasks.length > 0}>
                  <div
                    style={{
                      width: '100%',
                      'max-height': '120px',
                      'overflow-y': 'auto',
                      'margin-bottom': '20px',
                      'text-align': 'left',
                    }}
                  >
                    <For each={props.completedTasks}>
                      {(task) => (
                        <div
                          style={{
                            display: 'flex',
                            'align-items': 'flex-start',
                            gap: '8px',
                            padding: '6px 0',
                            'border-bottom': `1px solid ${tempoDesign.colors.border}`,
                          }}
                        >
                          <CheckCircle
                            size={16}
                            weight="fill"
                            color={tempoDesign.colors.frog}
                            style={{ 'flex-shrink': 0, 'margin-top': '2px' }}
                          />
                          <div
                            style={{
                              'font-size': tempoDesign.typography.sizes.sm,
                              color: tempoDesign.colors.foreground,
                              'line-height': '1.4',
                            }}
                          >
                            <RichText content={task.title} />
                          </div>
                        </div>
                      )}
                    </For>
                  </div>
                </Show>

                {/* Buttons */}
                <div
                  style={{
                    display: 'flex',
                    gap: '12px',
                    width: '100%',
                    'max-width': '400px',
                  }}
                >
                  <Button
                    variant="outline"
                    onClick={props.onClose}
                    style={{
                      flex: 1,
                      height: '48px',
                      'font-size': tempoDesign.typography.sizes.base,
                      'font-weight': tempoDesign.typography.weights.medium,
                      'border-width': '2px',
                    }}
                  >
                    Close
                  </Button>
                  <Show when={props.actionLabel && props.onAction}>
                    <Button
                      onClick={handleAction}
                      style={{
                        flex: 2,
                        height: '48px',
                        'font-size': tempoDesign.typography.sizes.base,
                        'font-weight': tempoDesign.typography.weights.semibold,
                        background: getAccentGradient(),
                        border: 'none',
                        'box-shadow': `0 4px 16px ${getIconColor()}40`,
                        transition: 'all 0.2s ease',
                      }}
                      onMouseEnter={(e) => {
                        e.currentTarget.style.transform = 'translateY(-2px)';
                        e.currentTarget.style.boxShadow = `0 8px 24px ${getIconColor()}50`;
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.transform = 'translateY(0)';
                        e.currentTarget.style.boxShadow = `0 4px 16px ${getIconColor()}40`;
                      }}
                    >
                      {props.actionLabel}
                    </Button>
                  </Show>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>

        <style>{`
          @keyframes fadeIn {
            from { opacity: 0; }
            to { opacity: 1; }
          }
          @keyframes modalSlideIn {
            from { opacity: 0; transform: translateY(-40px) scale(0.9); }
            to { opacity: 1; transform: translateY(0) scale(1); }
          }
          @keyframes scaleIn {
            0% { transform: scale(0.5) rotate(-10deg); opacity: 0; }
            50% { transform: scale(1.1) rotate(5deg); }
            100% { transform: scale(1) rotate(0deg); opacity: 1; }
          }
          @keyframes pulse {
            0%, 100% { transform: scale(1); opacity: 0.2; }
            50% { transform: scale(1.2); opacity: 0.4; }
          }
          @keyframes sparkle {
            0% { opacity: 0; transform: scale(0) rotate(0deg); }
            50% { opacity: 1; transform: scale(1.2) rotate(180deg); }
            100% { opacity: 0; transform: scale(0.8) rotate(360deg); }
          }
        `}</style>
      </Portal>
    </Show>
  );
};
