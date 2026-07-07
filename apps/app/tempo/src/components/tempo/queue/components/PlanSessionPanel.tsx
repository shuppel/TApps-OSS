/**
 * PlanSessionPanel - Slide-in panel for planning a session from queue tasks
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import {
  Component,
  createSignal,
  createEffect,
  createMemo,
  For,
  Show,
  onMount,
  onCleanup,
} from 'solid-js';
import { X, Clock, CalendarBlank, Lightning, Sparkle } from 'phosphor-solid';
import { useNavigate } from '@tanstack/solid-router';
import { tempoDesign } from '../../theme/tempo-design';
import { Button } from '../../ui/button';
import { NeoCheckbox } from '../../ui/neo-checkbox';
import { Paywall } from '../../../common/Paywall';
import { canUseTempoAI } from '@shared/auth';
import { authFetch } from '@shared/auth';
import { logger } from '@shared/auth';
import { type SuggestionStrategy, type SessionSuggestion, formatDuration } from '../types';
import { RichText } from '../../shared';
import { QueueService } from '../services/queue.service';
import { SessionStorageService } from '../../services/session-storage.service';
import { getLocalToday, getLocalTomorrow } from '../../lib/date-utils';

const log = logger.create('PlanSessionPanel');

interface PlanSessionPanelProps {
  isOpen: boolean;
  onClose: () => void;
  onSessionCreated: () => void;
}

const TIME_PRESETS = [
  { label: '30m', minutes: 30 },
  { label: '1h', minutes: 60 },
  { label: '2h', minutes: 120 },
  { label: 'Half-day', minutes: 240 },
];

const DATE_PRESETS = [
  { label: 'Today', getValue: () => getLocalToday() },
  { label: 'Tomorrow', getValue: () => getLocalTomorrow() },
];

const STRATEGY_OPTIONS: { value: SuggestionStrategy; label: string; description: string }[] = [
  { value: 'priority', label: 'Priority First', description: 'Frogs and urgent tasks first' },
  { value: 'quick-wins', label: 'Quick Wins', description: 'Shorter tasks first' },
  { value: 'due-date', label: 'Due Date', description: 'Closest deadlines first' },
  { value: 'balanced', label: 'Balanced', description: 'Mix of priority and duration' },
];

export const PlanSessionPanel: Component<PlanSessionPanelProps> = (props) => {
  const navigate = useNavigate();

  // Form state
  const [availableMinutes, setAvailableMinutes] = createSignal(60);
  const [customMinutes, setCustomMinutes] = createSignal('');
  const [targetDate, setTargetDate] = createSignal(getLocalToday());
  const [customDate, setCustomDate] = createSignal('');
  const [strategy, setStrategy] = createSignal<SuggestionStrategy>('priority');
  const [showStrategyPicker, setShowStrategyPicker] = createSignal(false);

  // Suggestion state
  const [suggestion, setSuggestion] = createSignal<SessionSuggestion | null>(null);
  const [selectedTaskIds, setSelectedTaskIds] = createSignal<Set<string>>(new Set());
  const [isLoading, setIsLoading] = createSignal(false);
  const [isCreating, setIsCreating] = createSignal(false);

  // Premium feature state
  const [showPaywall, setShowPaywall] = createSignal(false);
  const hasPremium = createMemo(() => canUseTempoAI().allowed);

  // Custom time popout state
  const [showCustomTimePopout, setShowCustomTimePopout] = createSignal(false);
  const [tempCustomMinutes, setTempCustomMinutes] = createSignal('');

  // Check if user has set strategy preference
  const [needsStrategyPrompt, setNeedsStrategyPrompt] = createSignal(false);

  onMount(() => {
    if (!QueueService.hasSetStrategy()) {
      setNeedsStrategyPrompt(true);
    } else {
      const settings = QueueService.getSettings();
      setStrategy(settings.suggestionStrategy);
    }
  });

  // ESC key handler to close the panel
  createEffect(() => {
    if (!props.isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        // If custom time popout is open, close it first
        if (showCustomTimePopout()) {
          setShowCustomTimePopout(false);
        } else if (showStrategyPicker()) {
          setShowStrategyPicker(false);
        } else {
          props.onClose();
        }
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    onCleanup(() => document.removeEventListener('keydown', handleKeyDown));
  });

  // Load suggestions when params change
  createEffect(() => {
    if (!props.isOpen) return;

    (async () => {
      setIsLoading(true);
      try {
        const result = await QueueService.suggestTasksForSession(availableMinutes(), strategy());
        setSuggestion(result);
        // Auto-select all suggested tasks
        setSelectedTaskIds(new Set(result.tasks.map((t) => t.id)));
      } catch (error) {
        log.error('Failed to load suggestions', error);
      } finally {
        setIsLoading(false);
      }
    })();
  });

  // Selected tasks details
  const selectedTasks = createMemo(() => {
    if (!suggestion()) return [];
    return suggestion()!.tasks.filter((t) => selectedTaskIds().has(t.id));
  });

  const selectedDuration = createMemo(() =>
    selectedTasks().reduce((sum, t) => sum + t.duration, 0)
  );

  const utilizationPercent = createMemo(() =>
    Math.round((selectedDuration() / availableMinutes()) * 100)
  );

  // Handlers
  const handleTimePreset = (minutes: number) => {
    setAvailableMinutes(minutes);
    setCustomMinutes('');
  };

  const openCustomTimePopout = () => {
    setTempCustomMinutes(customMinutes() || String(availableMinutes()));
    setShowCustomTimePopout(true);
  };

  const saveCustomTime = () => {
    const parsed = parseInt(tempCustomMinutes());
    if (!isNaN(parsed) && parsed > 0) {
      setCustomMinutes(String(parsed));
      setAvailableMinutes(parsed);
    }
    setShowCustomTimePopout(false);
  };

  const cancelCustomTime = () => {
    setShowCustomTimePopout(false);
    setTempCustomMinutes('');
  };

  const handleDatePreset = (getValue: () => string) => {
    setTargetDate(getValue());
    setCustomDate('');
  };

  const handleCustomDate = (value: string) => {
    setCustomDate(value);
    if (value) {
      setTargetDate(value);
    }
  };

  const handleStrategySelect = (value: SuggestionStrategy) => {
    setStrategy(value);
    QueueService.saveSettings({ suggestionStrategy: value });
    setShowStrategyPicker(false);
    setNeedsStrategyPrompt(false);
  };

  const toggleTaskSelection = (taskId: string) => {
    setSelectedTaskIds((prev) => {
      const next = new Set(prev);
      if (next.has(taskId)) {
        next.delete(taskId);
      } else {
        next.add(taskId);
      }
      return next;
    });
  };

  const handleCreateSession = async () => {
    if (selectedTasks().length === 0 || isCreating()) return;

    setIsCreating(true);
    try {
      const storageService = new SessionStorageService();
      let storyBlocks;

      // Premium users get AI-powered composition
      if (hasPremium()) {
        try {
          // Send tasks to AI for smart organization
          const taskStrings = selectedTasks().map((t) => {
            const frogPrefix = t.isFrog ? 'FROG ' : '';
            return `${frogPrefix}${t.title} (${t.duration} min)`;
          });

          const response = await authFetch('/api/tasks/process', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ tasks: taskStrings }),
          });

          if (response.ok) {
            const data = await response.json();

            // Transform AI stories into session story blocks
            storyBlocks = (data.stories || []).map(
              (story: {
                title?: string;
                tasks?: { title?: string; duration?: number; isFrog?: boolean }[];
                estimatedDuration?: number;
                needsBreaks?: boolean;
              }) => {
                const storyTasks = story.tasks || [];
                const totalDuration =
                  story.estimatedDuration ||
                  storyTasks.reduce((sum, t) => sum + (t.duration || 25), 0);

                const timeBoxes = [];

                // Work timebox with tasks
                if (storyTasks.length > 0) {
                  timeBoxes.push({
                    type: 'work' as const,
                    duration: totalDuration,
                    tasks: storyTasks.map((t) => ({
                      title: t.title || '',
                      duration: t.duration || 25,
                      isFrog: t.isFrog || false,
                      tags: [],
                    })),
                    status: 'todo' as const,
                  });
                }

                // Add break if suggested
                if (story.needsBreaks && totalDuration >= 45) {
                  timeBoxes.push({
                    type: 'break' as const,
                    duration: 10,
                    tasks: [],
                    status: 'todo' as const,
                  });
                }

                return {
                  id: crypto.randomUUID(),
                  title: story.title || 'Focus Block',
                  timeBoxes,
                  totalDuration,
                  progress: 0,
                  taskIds: [],
                };
              }
            );

            log.info(
              `AI composed ${storyBlocks.length} focus blocks from ${selectedTasks().length} tasks`
            );
          } else {
            // Fall back to basic creation if AI fails
            log.warn('AI composition failed, falling back to basic creation');
            storyBlocks = null;
          }
        } catch (aiError) {
          log.warn('AI composition error, falling back to basic creation', aiError);
          storyBlocks = null;
        }
      }

      // Basic creation (free tier or AI fallback)
      if (!storyBlocks) {
        storyBlocks = selectedTasks().map((task) => ({
          id: task.id,
          title: task.title,
          timeBoxes: [
            {
              type: 'work' as const,
              duration: task.duration,
              tasks: [
                {
                  title: task.title,
                  duration: task.duration,
                  isFrog: task.isFrog,
                  tags: task.tags,
                },
              ],
              status: 'todo' as const,
            },
          ],
          totalDuration: task.duration,
          progress: 0,
          taskIds: [task.id],
        }));
      }

      // Save session
      const session = {
        date: targetDate(),
        storyBlocks,
        status: 'planned' as const,
        totalDuration: selectedDuration(),
        lastUpdated: new Date().toISOString(),
      };
      await storageService.saveSession(targetDate(), session);

      // Schedule the tasks
      for (const task of selectedTasks()) {
        await QueueService.scheduleTask(task.id, targetDate());
      }

      log.info(`Created session for ${targetDate()} with ${selectedTasks().length} tasks`);
      props.onSessionCreated();

      // Navigate to the session
      navigate({ to: `/tempo/sessions/${targetDate()}` });
    } catch (error) {
      log.error('Failed to create session', error);
    } finally {
      setIsCreating(false);
    }
  };

  return (
    <Show when={props.isOpen}>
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
          display: 'flex',
          'flex-direction': 'column',
          animation: 'slideInFromRight 0.3s ease-out',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <style>
          {`
            @keyframes slideInFromRight {
              from { transform: translateX(100%); }
              to { transform: translateX(0); }
            }
          `}
        </style>

        {/* Header */}
        <div
          style={{
            display: 'flex',
            'align-items': 'center',
            'justify-content': 'space-between',
            padding: '20px 24px',
            'border-bottom': `1px solid ${tempoDesign.colors.border}`,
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
            Plan Your Session
          </h2>
          <Button variant="ghost" size="icon" onClick={props.onClose} aria-label="Close">
            <X size={20} />
          </Button>
        </div>

        {/* Content */}
        <div style={{ flex: 1, 'overflow-y': 'auto', padding: '24px' }}>
          {/* Strategy prompt (first time) */}
          <Show when={needsStrategyPrompt()}>
            <div
              style={{
                padding: '16px',
                'border-radius': tempoDesign.radius.lg,
                background: `${tempoDesign.colors.primary}10`,
                border: `1px solid ${tempoDesign.colors.primary}30`,
                'margin-bottom': '24px',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  'align-items': 'center',
                  gap: '8px',
                  'margin-bottom': '12px',
                }}
              >
                <Lightning size={18} color={tempoDesign.colors.primary} />
                <span
                  style={{
                    'font-size': tempoDesign.typography.sizes.sm,
                    'font-weight': '600',
                    color: tempoDesign.colors.foreground,
                  }}
                >
                  How should we suggest tasks?
                </span>
              </div>
              <div style={{ display: 'flex', 'flex-direction': 'column', gap: '8px' }}>
                <For each={STRATEGY_OPTIONS}>
                  {(option) => (
                    <button
                      type="button"
                      onClick={() => handleStrategySelect(option.value)}
                      style={{
                        display: 'flex',
                        'flex-direction': 'column',
                        'align-items': 'flex-start',
                        gap: '2px',
                        padding: '12px',
                        'border-radius': tempoDesign.radius.md,
                        border: `1px solid ${tempoDesign.colors.border}`,
                        background: tempoDesign.colors.card,
                        cursor: 'pointer',
                        'text-align': 'left',
                      }}
                    >
                      <span
                        style={{
                          'font-size': tempoDesign.typography.sizes.sm,
                          'font-weight': '500',
                          color: tempoDesign.colors.foreground,
                        }}
                      >
                        {option.label}
                      </span>
                      <span
                        style={{
                          'font-size': tempoDesign.typography.sizes.xs,
                          color: tempoDesign.colors.mutedForeground,
                        }}
                      >
                        {option.description}
                      </span>
                    </button>
                  )}
                </For>
              </div>
            </div>
          </Show>

          {/* Time selection */}
          <div style={{ 'margin-bottom': '24px' }}>
            <label
              style={{
                display: 'block',
                'font-size': tempoDesign.typography.sizes.sm,
                'font-weight': '500',
                color: tempoDesign.colors.foreground,
                'margin-bottom': '8px',
              }}
            >
              <Clock size={14} style={{ 'margin-right': '6px', 'vertical-align': 'middle' }} />
              How much time do you have?
            </label>
            <div style={{ display: 'flex', gap: '8px', 'flex-wrap': 'wrap' }}>
              <For each={TIME_PRESETS}>
                {(preset) => (
                  <button
                    type="button"
                    onClick={() => handleTimePreset(preset.minutes)}
                    style={{
                      padding: '8px 14px',
                      'border-radius': tempoDesign.radius.md,
                      border: `1px solid ${
                        availableMinutes() === preset.minutes && !customMinutes()
                          ? tempoDesign.colors.primary
                          : tempoDesign.colors.border
                      }`,
                      background:
                        availableMinutes() === preset.minutes && !customMinutes()
                          ? `${tempoDesign.colors.primary}15`
                          : 'transparent',
                      color:
                        availableMinutes() === preset.minutes && !customMinutes()
                          ? tempoDesign.colors.primary
                          : tempoDesign.colors.foreground,
                      'font-size': tempoDesign.typography.sizes.sm,
                      'font-weight': '500',
                      cursor: 'pointer',
                    }}
                  >
                    {preset.label}
                  </button>
                )}
              </For>
              {/* Custom time button with popout */}
              <div style={{ position: 'relative' }}>
                <button
                  type="button"
                  onClick={openCustomTimePopout}
                  style={{
                    padding: '8px 14px',
                    'border-radius': tempoDesign.radius.md,
                    border: `1px solid ${customMinutes() ? tempoDesign.colors.primary : tempoDesign.colors.border}`,
                    background: customMinutes() ? `${tempoDesign.colors.primary}15` : 'transparent',
                    color: customMinutes()
                      ? tempoDesign.colors.primary
                      : tempoDesign.colors.foreground,
                    'font-size': tempoDesign.typography.sizes.sm,
                    'font-weight': '500',
                    cursor: 'pointer',
                  }}
                >
                  {customMinutes() ? `${customMinutes()}m` : 'Custom'}
                </button>

                {/* Custom time popout */}
                <Show when={showCustomTimePopout()}>
                  <div
                    style={{
                      position: 'absolute',
                      top: '100%',
                      left: '50%',
                      transform: 'translateX(-50%)',
                      'margin-top': '8px',
                      padding: '16px',
                      'border-radius': tempoDesign.radius.lg,
                      background: tempoDesign.colors.card,
                      border: `1px solid ${tempoDesign.colors.border}`,
                      'box-shadow': tempoDesign.shadows.lg,
                      'z-index': 100,
                      'min-width': '200px',
                    }}
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div
                      style={{
                        display: 'flex',
                        'align-items': 'center',
                        'justify-content': 'space-between',
                        'margin-bottom': '12px',
                      }}
                    >
                      <span
                        style={{
                          'font-size': tempoDesign.typography.sizes.sm,
                          'font-weight': '600',
                          color: tempoDesign.colors.foreground,
                        }}
                      >
                        Custom Time
                      </span>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={cancelCustomTime}
                        aria-label="Close"
                        style={{ width: '24px', height: '24px' }}
                      >
                        <X size={14} />
                      </Button>
                    </div>

                    <div style={{ 'margin-bottom': '16px' }}>
                      <div
                        style={{
                          display: 'flex',
                          'align-items': 'center',
                          gap: '8px',
                        }}
                      >
                        <input
                          type="number"
                          value={tempCustomMinutes()}
                          onInput={(e) => setTempCustomMinutes(e.currentTarget.value)}
                          placeholder="Enter minutes"
                          style={{
                            flex: 1,
                            padding: '10px 12px',
                            'border-radius': tempoDesign.radius.md,
                            border: `1px solid ${tempoDesign.colors.border}`,
                            background: tempoDesign.colors.background,
                            color: tempoDesign.colors.foreground,
                            'font-size': tempoDesign.typography.sizes.base,
                            outline: 'none',
                          }}
                          min="1"
                        />
                        <span
                          style={{
                            'font-size': tempoDesign.typography.sizes.sm,
                            color: tempoDesign.colors.mutedForeground,
                          }}
                        >
                          min
                        </span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={saveCustomTime}
                      style={{
                        width: '100%',
                        padding: '8px 16px',
                        'border-radius': tempoDesign.radius.md,
                        border: 'none',
                        background: tempoDesign.colors.primary,
                        color: tempoDesign.colors.primaryForeground,
                        'font-size': tempoDesign.typography.sizes.sm,
                        'font-weight': '600',
                        cursor: 'pointer',
                      }}
                    >
                      Set Time
                    </button>
                  </div>
                </Show>
              </div>
            </div>
          </div>

          {/* Date selection */}
          <div style={{ 'margin-bottom': '24px' }}>
            <label
              style={{
                display: 'block',
                'font-size': tempoDesign.typography.sizes.sm,
                'font-weight': '500',
                color: tempoDesign.colors.foreground,
                'margin-bottom': '8px',
              }}
            >
              <CalendarBlank
                size={14}
                style={{ 'margin-right': '6px', 'vertical-align': 'middle' }}
              />
              When?
            </label>
            <div style={{ display: 'flex', gap: '8px', 'flex-wrap': 'wrap' }}>
              <For each={DATE_PRESETS}>
                {(preset) => (
                  <button
                    type="button"
                    onClick={() => handleDatePreset(preset.getValue)}
                    style={{
                      padding: '8px 14px',
                      'border-radius': tempoDesign.radius.md,
                      border: `1px solid ${
                        targetDate() === preset.getValue() && !customDate()
                          ? tempoDesign.colors.primary
                          : tempoDesign.colors.border
                      }`,
                      background:
                        targetDate() === preset.getValue() && !customDate()
                          ? `${tempoDesign.colors.primary}15`
                          : 'transparent',
                      color:
                        targetDate() === preset.getValue() && !customDate()
                          ? tempoDesign.colors.primary
                          : tempoDesign.colors.foreground,
                      'font-size': tempoDesign.typography.sizes.sm,
                      'font-weight': '500',
                      cursor: 'pointer',
                    }}
                  >
                    {preset.label}
                  </button>
                )}
              </For>
              <input
                type="date"
                value={customDate()}
                onInput={(e) => handleCustomDate(e.currentTarget.value)}
                style={{
                  padding: '8px 12px',
                  'border-radius': tempoDesign.radius.md,
                  border: `1px solid ${customDate() ? tempoDesign.colors.primary : tempoDesign.colors.border}`,
                  background: customDate() ? `${tempoDesign.colors.primary}15` : 'transparent',
                  color: tempoDesign.colors.foreground,
                  'font-size': tempoDesign.typography.sizes.sm,
                  outline: 'none',
                }}
              />
            </div>
          </div>

          {/* Divider */}
          <div
            style={{
              height: '1px',
              background: tempoDesign.colors.border,
              'margin-bottom': '24px',
            }}
          />

          {/* Suggested tasks */}
          <div>
            <div
              style={{
                display: 'flex',
                'align-items': 'center',
                'justify-content': 'space-between',
                'margin-bottom': '12px',
              }}
            >
              <span
                style={{
                  'font-size': tempoDesign.typography.sizes.sm,
                  'font-weight': '500',
                  color: tempoDesign.colors.foreground,
                }}
              >
                Suggested Tasks
              </span>
              <span
                style={{
                  'font-size': tempoDesign.typography.sizes.xs,
                  color:
                    utilizationPercent() > 100
                      ? tempoDesign.colors.destructive
                      : tempoDesign.colors.mutedForeground,
                }}
              >
                {formatDuration(selectedDuration())} of {formatDuration(availableMinutes())} (
                {utilizationPercent()}%)
              </span>
            </div>

            <Show when={isLoading()}>
              <p
                style={{
                  'font-size': tempoDesign.typography.sizes.sm,
                  color: tempoDesign.colors.mutedForeground,
                  padding: '24px',
                  'text-align': 'center',
                }}
              >
                Loading suggestions...
              </p>
            </Show>

            <Show when={!isLoading() && suggestion()}>
              <div style={{ display: 'flex', 'flex-direction': 'column', gap: '8px' }}>
                <For each={suggestion()!.tasks}>
                  {(task) => (
                    <div
                      onClick={() => toggleTaskSelection(task.id)}
                      style={{
                        display: 'flex',
                        'align-items': 'center',
                        gap: '12px',
                        padding: '12px',
                        'border-radius': tempoDesign.radius.md,
                        background: selectedTaskIds().has(task.id)
                          ? tempoDesign.colors.secondary
                          : tempoDesign.colors.card,
                        border: `1px solid ${
                          selectedTaskIds().has(task.id)
                            ? tempoDesign.colors.primary
                            : tempoDesign.colors.cardBorder
                        }`,
                        cursor: 'pointer',
                      }}
                    >
                      {/* Checkbox */}
                      <NeoCheckbox
                        checked={selectedTaskIds().has(task.id)}
                        onChange={() => {}} // Row click handles toggle
                        size="md"
                        variant="primary"
                      />

                      {/* Content */}
                      <div style={{ flex: 1, 'min-width': 0 }}>
                        <div
                          style={{
                            display: 'flex',
                            'align-items': 'center',
                            gap: '6px',
                            'margin-bottom': '4px',
                          }}
                        >
                          <Show when={task.isFrog}>
                            <span
                              style={{
                                padding: '2px 6px',
                                'border-radius': '4px',
                                background: `${tempoDesign.colors.frog}20`,
                                'font-size': '10px',
                                'font-weight': '600',
                                color: tempoDesign.colors.frog,
                              }}
                            >
                              FROG
                            </span>
                          </Show>
                          <span
                            style={{
                              'font-size': tempoDesign.typography.sizes.sm,
                              'font-weight': '500',
                              color: tempoDesign.colors.foreground,
                              'white-space': 'nowrap',
                              overflow: 'hidden',
                              'text-overflow': 'ellipsis',
                            }}
                          >
                            <RichText content={task.title} />
                          </span>
                        </div>
                        <span
                          style={{
                            'font-size': tempoDesign.typography.sizes.xs,
                            color: tempoDesign.colors.mutedForeground,
                          }}
                        >
                          {formatDuration(task.duration)}
                        </span>
                      </div>
                    </div>
                  )}
                </For>

                <Show when={suggestion()!.tasks.length === 0}>
                  <p
                    style={{
                      'font-size': tempoDesign.typography.sizes.sm,
                      color: tempoDesign.colors.mutedForeground,
                      padding: '24px',
                      'text-align': 'center',
                    }}
                  >
                    No tasks match the available time
                  </p>
                </Show>
              </div>
            </Show>
          </div>
        </div>

        {/* Footer */}
        <div
          style={{
            padding: '16px 24px',
            'border-top': `1px solid ${tempoDesign.colors.border}`,
            background: tempoDesign.colors.muted,
          }}
        >
          <Button
            variant="default"
            onClick={handleCreateSession}
            disabled={selectedTasks().length === 0 || isCreating()}
            style={{
              width: '100%',
              gap: '8px',
              background: hasPremium() ? tempoDesign.colors.primary : undefined,
            }}
          >
            <Show when={hasPremium()}>
              <Sparkle size={16} weight="fill" />
            </Show>
            {isCreating()
              ? hasPremium()
                ? 'Composing...'
                : 'Creating...'
              : hasPremium()
                ? `Auto-Compose Session (${selectedTasks().length} tasks)`
                : `Create Session (${selectedTasks().length} tasks)`}
          </Button>
          <Show when={hasPremium()}>
            <p
              style={{
                margin: '8px 0 0 0',
                'font-size': '11px',
                color: tempoDesign.colors.mutedForeground,
                'text-align': 'center',
              }}
            >
              Smart grouping with breaks
            </p>
          </Show>
        </div>
      </div>

      {/* Paywall for premium features */}
      <Paywall
        isOpen={showPaywall()}
        onClose={() => setShowPaywall(false)}
        feature="tempo_extras"
      />
    </Show>
  );
};
