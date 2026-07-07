/**
 * QuickAddTask - Inline task creation form
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Component, createSignal, Show, For, onCleanup, createEffect, createMemo } from 'solid-js';
import { Portal } from 'solid-js/web';
import { Plus, Clock, CalendarBlank, CaretDown, Tag, At } from 'phosphor-solid';
import { tempoDesign } from '../../theme/tempo-design';
import { NeoCheckbox } from '../../ui/neo-checkbox';
import { NeoNumberInput } from '../../ui/neo-number-input';
import type { TaskPriority } from '../../lib/types';
import { PRIORITY_CONFIG, PRIORITY_ORDER } from '../types';
import { TagAutocomplete, TagChipGroup, MentionChipGroup, LedgerMentionInput } from '../../shared';
import { parseMentions, parseTagMentions } from '@shared/core';
import { LedgerService } from '../../ledger/services/ledger.service';

interface QuickAddTaskProps {
  onAdd: (task: {
    title: string;
    duration: number;
    priority: TaskPriority;
    isFrog: boolean;
    dueDate?: string;
    tags?: string[];
    mentions?: Array<{ entryId: string; entryName: string }>;
  }) => Promise<void>;
  defaultDuration?: number;
}

export const QuickAddTask: Component<QuickAddTaskProps> = (props) => {
  const [isExpanded, setIsExpanded] = createSignal(false);
  const [title, setTitle] = createSignal('');
  const [duration, setDuration] = createSignal(props.defaultDuration || 25);
  const [priority, setPriority] = createSignal<TaskPriority>('medium');
  const [isFrog, setIsFrog] = createSignal(false);
  const [dueDate, setDueDate] = createSignal('');
  const [isSubmitting, setIsSubmitting] = createSignal(false);
  const [showPriorityDropdown, setShowPriorityDropdown] = createSignal(false);
  const [dropdownPos, setDropdownPos] = createSignal({ x: 0, y: 0 });
  const [manualTags, setManualTags] = createSignal<string[]>([]);
  const [tagInput, setTagInput] = createSignal('');
  const [showTagInput, setShowTagInput] = createSignal(false);
  // Note: mentions are now stored inline in the title using @[Name](id) syntax
  let priorityButtonRef: HTMLButtonElement | undefined;

  // Auto-extract tags from title (# syntax)
  const autoExtractedTags = createMemo(() => {
    const titleText = title();
    if (!titleText) return [];
    const tagMentions = parseTagMentions(titleText);
    return tagMentions.map((tm) => tm.tagName.toLowerCase());
  });

  // Combined tags: manual + auto-extracted (deduplicated, case-insensitive)
  const allTags = createMemo(() => {
    const manual = manualTags().map((t) => t.toLowerCase());
    const auto = autoExtractedTags();
    const combined = [...manual, ...auto];
    // Deduplicate
    return Array.from(new Set(combined));
  });

  // Auto-extracted mentions from title (@ syntax) - for display
  const [displayMentions, setDisplayMentions] = createSignal<
    Array<{ entryId: string; entryName: string }>
  >([]);

  // Update mentions when title changes
  createEffect(() => {
    const titleText = title();
    if (!titleText) {
      setDisplayMentions([]);
      return;
    }

    LedgerService.getAllEntries()
      .then((entries) => {
        const parsed = parseMentions(titleText, entries);
        setDisplayMentions(parsed.map((m) => ({ entryId: m.entryId, entryName: m.entryName })));
      })
      .catch(() => {
        setDisplayMentions([]);
      });
  });

  // Close dropdown on outside click
  const handleClickOutside = (e: MouseEvent) => {
    if (
      showPriorityDropdown() &&
      priorityButtonRef &&
      !priorityButtonRef.contains(e.target as Node)
    ) {
      setShowPriorityDropdown(false);
    }
  };

  // Attach/detach click listener
  const setupClickOutside = () => {
    document.addEventListener('click', handleClickOutside);
    onCleanup(() => document.removeEventListener('click', handleClickOutside));
  };
  setupClickOutside();

  const openPriorityDropdown = () => {
    if (priorityButtonRef) {
      const rect = priorityButtonRef.getBoundingClientRect();
      setDropdownPos({ x: rect.left, y: rect.bottom + 4 });
    }
    setShowPriorityDropdown(true);
  };

  const resetForm = () => {
    setTitle('');
    setDuration(props.defaultDuration || 25);
    setPriority('medium');
    setIsFrog(false);
    setDueDate('');
    setManualTags([]);
    setTagInput('');
    setShowTagInput(false);
  };

  const handleAddTag = (tag: string) => {
    const trimmed = tag.trim().toLowerCase();
    const currentManual = manualTags();
    const currentAuto = autoExtractedTags();
    // Only add if not already in manual or auto-extracted
    if (trimmed && !currentManual.includes(trimmed) && !currentAuto.includes(trimmed)) {
      setManualTags([...currentManual, trimmed]);
    }
    setTagInput('');
  };

  const handleRemoveTag = (tag: string) => {
    // Only allow removal of manually added tags
    setManualTags(manualTags().filter((t) => t !== tag));
  };

  const handleSubmit = async (e: Event) => {
    e.preventDefault();
    const taskTitle = title().trim();
    if (!taskTitle || isSubmitting()) return;

    setIsSubmitting(true);
    try {
      // Parse mentions from title text
      const entries = await LedgerService.getAllEntries();
      const parsedMentions = parseMentions(taskTitle, entries);
      const mentionsData =
        parsedMentions.length > 0
          ? parsedMentions.map((m) => ({ entryId: m.entryId, entryName: m.entryName }))
          : undefined;

      // Use combined tags (manual + auto-extracted)
      const combinedTags = allTags();

      await props.onAdd({
        title: taskTitle,
        duration: duration(),
        priority: priority(),
        isFrog: isFrog(),
        dueDate: dueDate() || undefined,
        tags: combinedTags.length > 0 ? combinedTags : undefined,
        mentions: mentionsData,
      });
      resetForm();
      // Keep form expanded for quick consecutive adds
    } catch {
      // Error handled by parent
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <>
      <style>
        {`
          @keyframes button-pulse {
            0%, 100% {
              filter: brightness(1);
            }
            50% {
              filter: brightness(1.05);
            }
          }
          
          @keyframes shimmer {
            0% {
              left: -100%;
            }
            100% {
              left: 100%;
            }
          }
          
          .add-task-button-wrapper {
            position: relative;
            width: 100%;
            padding: 4px 0;
          }
          
          .add-task-button {
            position: relative;
            display: flex;
            align-items: center;
            justify-content: flex-start;
            gap: 10px;
            width: 100%;
            padding: 18px 24px;
            background: linear-gradient(135deg, ${tempoDesign.colors.primary} 0%, ${tempoDesign.colors.primaryHover} 100%);
            border: none;
            color: ${tempoDesign.colors.primaryForeground};
            font-size: ${tempoDesign.typography.sizes.base};
            font-weight: ${tempoDesign.typography.weights.semibold};
            letter-spacing: 0.01em;
            cursor: pointer;
            transition: all ${tempoDesign.transitions.normal};
            border-radius: ${tempoDesign.radius.lg};
            box-shadow: 
              0 0 0 1px ${tempoDesign.colors.primary}20,
              0 0 24px ${tempoDesign.colors.primary}60,
              0 4px 16px ${tempoDesign.colors.primary}40,
              0 1px 3px rgba(0, 0, 0, 0.3);
            overflow: hidden;
            animation: button-pulse 3s ease-in-out infinite;
          }
          
          .add-task-button-wrapper:hover .add-task-button {
            background: linear-gradient(135deg, ${tempoDesign.colors.primaryHover} 0%, ${tempoDesign.colors.primary} 100%);
            box-shadow: 
              0 0 0 1px ${tempoDesign.colors.primary}40,
              0 0 32px ${tempoDesign.colors.primary}80,
              0 6px 24px ${tempoDesign.colors.primary}50,
              0 2px 6px rgba(0, 0, 0, 0.4);
            transform: translateY(-2px);
          }
          
          .add-task-button-shimmer {
            position: absolute;
            top: 0;
            left: -100%;
            width: 100%;
            height: 100%;
            background: linear-gradient(90deg, transparent, rgba(255, 255, 255, 0.1), transparent);
            animation: shimmer 3s infinite;
            pointer-events: none;
          }
        `}
      </style>
      <div
        style={{
          background: tempoDesign.colors.card,
          'border-radius': tempoDesign.radius.lg,
          border: `1px solid ${tempoDesign.colors.cardBorder}`,
          overflow: 'hidden',
        }}
      >
        <Show
          when={isExpanded()}
          fallback={
            <div class="add-task-button-wrapper">
              <button type="button" onClick={() => setIsExpanded(true)} class="add-task-button">
                <div class="add-task-button-shimmer" />
                <Plus size={20} weight="bold" />
                <span>Add Task</span>
              </button>
            </div>
          }
        >
          <form onSubmit={handleSubmit} style={{ padding: '16px' }}>
            {/* Title input with mentions */}
            <div style={{ 'margin-bottom': '12px' }}>
              <LedgerMentionInput
                value={title()}
                onChange={setTitle}
                placeholder="What needs to be done? Use @ for mentions, # for tags"
                disabled={isSubmitting()}
                usePortal={true}
                enableTagMentions={true}
              />
            </div>

            {/* Options row */}
            <div
              style={{
                display: 'flex',
                'align-items': 'center',
                gap: '12px',
                'flex-wrap': 'wrap',
                'margin-bottom': '12px',
              }}
            >
              {/* Duration */}
              <div
                style={{
                  display: 'flex',
                  'align-items': 'center',
                  gap: '6px',
                }}
              >
                <Clock size={14} color={tempoDesign.colors.mutedForeground} />
                <NeoNumberInput
                  value={duration()}
                  onChange={setDuration}
                  min={1}
                  max={480}
                  disabled={isSubmitting()}
                  width="50px"
                  suffix="min"
                  aria-label="Duration in minutes"
                />
              </div>

              {/* Priority dropdown */}
              <div>
                <button
                  ref={priorityButtonRef}
                  type="button"
                  data-onboarding-id="tempo-quick-add-priority"
                  onClick={openPriorityDropdown}
                  disabled={isSubmitting()}
                  style={{
                    display: 'flex',
                    'align-items': 'center',
                    gap: '6px',
                    padding: '6px 10px',
                    'border-radius': tempoDesign.radius.sm,
                    border: `1px solid ${tempoDesign.colors.input}`,
                    background: PRIORITY_CONFIG[priority()].bg,
                    color: PRIORITY_CONFIG[priority()].color,
                    'font-size': tempoDesign.typography.sizes.xs,
                    'font-weight': '500',
                    cursor: 'pointer',
                  }}
                >
                  {PRIORITY_CONFIG[priority()].label}
                  <CaretDown size={12} />
                </button>

                <Show when={showPriorityDropdown()}>
                  <Portal>
                    <div
                      style={{
                        position: 'fixed',
                        top: `${dropdownPos().y}px`,
                        left: `${dropdownPos().x}px`,
                        background: tempoDesign.colors.card,
                        border: `1px solid ${tempoDesign.colors.border}`,
                        'border-radius': tempoDesign.radius.md,
                        'box-shadow': tempoDesign.shadows.lg,
                        'z-index': '10000',
                        'min-width': '100px',
                        overflow: 'hidden',
                      }}
                    >
                      <For each={PRIORITY_ORDER}>
                        {(p) => (
                          <button
                            type="button"
                            onClick={() => {
                              setPriority(p);
                              setShowPriorityDropdown(false);
                            }}
                            style={{
                              display: 'flex',
                              'align-items': 'center',
                              gap: '8px',
                              width: '100%',
                              padding: '8px 12px',
                              background:
                                priority() === p ? tempoDesign.colors.secondary : 'transparent',
                              border: 'none',
                              color: PRIORITY_CONFIG[p].color,
                              'font-size': tempoDesign.typography.sizes.xs,
                              'font-weight': '500',
                              cursor: 'pointer',
                              'text-align': 'left',
                            }}
                            onMouseEnter={(e) =>
                              (e.currentTarget.style.background = tempoDesign.colors.secondary)
                            }
                            onMouseLeave={(e) =>
                              (e.currentTarget.style.background =
                                priority() === p ? tempoDesign.colors.secondary : 'transparent')
                            }
                          >
                            <div
                              style={{
                                width: '8px',
                                height: '8px',
                                'border-radius': '50%',
                                background: PRIORITY_CONFIG[p].color,
                              }}
                            />
                            {PRIORITY_CONFIG[p].label}
                          </button>
                        )}
                      </For>
                    </div>
                  </Portal>
                </Show>
              </div>

              {/* Due date */}
              <div
                style={{
                  display: 'flex',
                  'align-items': 'center',
                  gap: '6px',
                }}
              >
                <CalendarBlank size={14} color={tempoDesign.colors.mutedForeground} />
                <input
                  type="date"
                  value={dueDate()}
                  onInput={(e) => setDueDate(e.currentTarget.value)}
                  disabled={isSubmitting()}
                  style={{
                    padding: '6px 8px',
                    'border-radius': tempoDesign.radius.sm,
                    border: `1px solid ${tempoDesign.colors.input}`,
                    background: tempoDesign.colors.background,
                    color: dueDate()
                      ? tempoDesign.colors.foreground
                      : tempoDesign.colors.mutedForeground,
                    'font-size': tempoDesign.typography.sizes.xs,
                    'font-family': tempoDesign.typography.fontFamily,
                    outline: 'none',
                  }}
                />
              </div>

              {/* Frog toggle */}
              <div
                data-onboarding-id="tempo-quick-add-frog"
                style={{
                  display: 'flex',
                  'align-items': 'center',
                  gap: '8px',
                  cursor: isSubmitting() ? 'not-allowed' : 'pointer',
                }}
                onClick={() => !isSubmitting() && setIsFrog(!isFrog())}
              >
                <NeoCheckbox
                  checked={isFrog()}
                  onChange={setIsFrog}
                  disabled={isSubmitting()}
                  size="sm"
                  variant="frog"
                  aria-label="Mark as frog task"
                />
                <span
                  style={{
                    'font-size': tempoDesign.typography.sizes.sm,
                    color: isFrog()
                      ? tempoDesign.colors.frog
                      : tempoDesign.colors.secondaryForeground,
                    'font-weight': isFrog() ? '600' : '500',
                    'user-select': 'none',
                    'letter-spacing': '0.02em',
                  }}
                >
                  Frog
                </span>
              </div>

              {/* Tags toggle button */}
              <button
                type="button"
                data-onboarding-id="tempo-quick-add-tags"
                onClick={() => setShowTagInput(!showTagInput())}
                disabled={isSubmitting()}
                style={{
                  display: 'flex',
                  'align-items': 'center',
                  gap: '6px',
                  padding: '6px 10px',
                  'border-radius': tempoDesign.radius.sm,
                  border: `1px solid ${showTagInput() || allTags().length > 0 ? tempoDesign.colors.primary : tempoDesign.colors.input}`,
                  background:
                    showTagInput() || allTags().length > 0
                      ? `${tempoDesign.colors.primary}15`
                      : 'transparent',
                  color:
                    showTagInput() || allTags().length > 0
                      ? tempoDesign.colors.primary
                      : tempoDesign.colors.mutedForeground,
                  'font-size': tempoDesign.typography.sizes.xs,
                  'font-weight': '500',
                  cursor: isSubmitting() ? 'not-allowed' : 'pointer',
                  transition: `all ${tempoDesign.transitions.fast}`,
                }}
              >
                <Tag size={14} />
                Tags{allTags().length > 0 ? ` (${allTags().length})` : ''}
              </button>

              {/* Mentions info button (read-only display) */}
              <button
                type="button"
                disabled={true}
                style={{
                  display: 'flex',
                  'align-items': 'center',
                  gap: '6px',
                  padding: '6px 10px',
                  'border-radius': tempoDesign.radius.sm,
                  border: `1px solid ${displayMentions().length > 0 ? tempoDesign.colors.primary : tempoDesign.colors.input}`,
                  background:
                    displayMentions().length > 0
                      ? `${tempoDesign.colors.primary}15`
                      : 'transparent',
                  color:
                    displayMentions().length > 0
                      ? tempoDesign.colors.primary
                      : tempoDesign.colors.mutedForeground,
                  'font-size': tempoDesign.typography.sizes.xs,
                  'font-weight': '500',
                  cursor: 'default',
                  opacity: displayMentions().length > 0 ? 1 : 0.6,
                  transition: `all ${tempoDesign.transitions.fast}`,
                }}
              >
                <At size={14} />
                Mentions{displayMentions().length > 0 ? ` (${displayMentions().length})` : ''}
              </button>
            </div>

            {/* Tags display section (auto-extracted + manual) */}
            <Show when={allTags().length > 0}>
              <div
                style={{
                  'margin-bottom': '12px',
                  padding: '12px',
                  background: tempoDesign.colors.muted,
                  'border-radius': tempoDesign.radius.md,
                }}
              >
                <div
                  style={{
                    'font-size': tempoDesign.typography.sizes.xs,
                    color: tempoDesign.colors.mutedForeground,
                    'margin-bottom': '8px',
                    'font-weight': tempoDesign.typography.weights.medium,
                  }}
                >
                  Tags {autoExtractedTags().length > 0 && '(includes # from title)'}
                </div>
                <TagChipGroup
                  tags={allTags()}
                  onRemove={(tag) => {
                    // Only allow removing manual tags, not auto-extracted ones
                    if (!autoExtractedTags().includes(tag)) {
                      handleRemoveTag(tag);
                    }
                  }}
                  size="sm"
                />
              </div>
            </Show>

            {/* Manual tag input section */}
            <Show when={showTagInput()}>
              <div
                style={{
                  'margin-bottom': '12px',
                  padding: '12px',
                  background: tempoDesign.colors.muted,
                  'border-radius': tempoDesign.radius.md,
                }}
              >
                {/* Tag input with autocomplete */}
                <TagAutocomplete
                  value={tagInput()}
                  onInput={setTagInput}
                  onSelect={handleAddTag}
                  onSubmit={() => {
                    if (tagInput().trim()) {
                      handleAddTag(tagInput());
                    }
                  }}
                  existingTags={allTags()}
                  placeholder="Add a tag..."
                  disabled={isSubmitting()}
                />
              </div>
            </Show>

            {/* Mentions display section (auto-extracted from title) */}
            <Show when={displayMentions().length > 0}>
              <div
                style={{
                  'margin-bottom': '12px',
                  padding: '12px',
                  background: tempoDesign.colors.muted,
                  'border-radius': tempoDesign.radius.md,
                }}
              >
                <div
                  style={{
                    'font-size': tempoDesign.typography.sizes.xs,
                    color: tempoDesign.colors.mutedForeground,
                    'margin-bottom': '8px',
                    'font-weight': tempoDesign.typography.weights.medium,
                  }}
                >
                  Mentions (from @ in title)
                </div>
                <MentionChipGroup mentions={displayMentions()} size="sm" />
              </div>
            </Show>

            {/* Action buttons */}
            <div
              style={{
                display: 'flex',
                'align-items': 'center',
                gap: '8px',
              }}
            >
              <button
                type="submit"
                disabled={!title().trim() || isSubmitting()}
                style={{
                  display: 'flex',
                  'align-items': 'center',
                  'justify-content': 'center',
                  gap: '6px',
                  padding: '8px 16px',
                  'border-radius': tempoDesign.radius.md,
                  border: 'none',
                  background: tempoDesign.colors.primary,
                  color: tempoDesign.colors.primaryForeground,
                  'font-size': tempoDesign.typography.sizes.sm,
                  'font-weight': '500',
                  cursor: !title().trim() || isSubmitting() ? 'not-allowed' : 'pointer',
                  opacity: !title().trim() || isSubmitting() ? 0.5 : 1,
                  transition: `all ${tempoDesign.transitions.fast}`,
                }}
              >
                <Plus size={16} weight="bold" />
                {isSubmitting() ? 'Adding...' : 'Add Task'}
              </button>

              <button
                type="button"
                onClick={() => {
                  setIsExpanded(false);
                  resetForm();
                }}
                disabled={isSubmitting()}
                style={{
                  padding: '8px 16px',
                  'border-radius': tempoDesign.radius.md,
                  border: `1px solid ${tempoDesign.colors.border}`,
                  background: 'transparent',
                  color: tempoDesign.colors.mutedForeground,
                  'font-size': tempoDesign.typography.sizes.sm,
                  cursor: 'pointer',
                  transition: `all ${tempoDesign.transitions.fast}`,
                }}
              >
                Cancel
              </button>
            </div>
          </form>
        </Show>
      </div>
    </>
  );
};
