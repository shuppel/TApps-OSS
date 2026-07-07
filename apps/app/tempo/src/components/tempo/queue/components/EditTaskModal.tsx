/**
 * EditTaskModal - Modal for editing existing queue tasks
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Component, Show, createSignal, createEffect, For, onCleanup } from 'solid-js';
import { Portal } from 'solid-js/web';
import { X, Clock, CalendarBlank, Trash, Warning, CaretDown, Tag } from 'phosphor-solid';
import { tempoDesign } from '../../theme/tempo-design';
import { Button } from '../../ui/button';
import { NeoCheckbox } from '../../ui/neo-checkbox';
import { NeoNumberInput } from '../../ui/neo-number-input';
import type { TaskPriority } from '../../lib/types';
import { type QueueTask, PRIORITY_CONFIG, PRIORITY_ORDER } from '../types';
import { QueueService } from '../services/queue.service';
import { logger } from '@shared/auth';
import { TagAutocomplete, TagChipGroup, LedgerMentionInput } from '../../shared';
import { parseMentions } from '@shared/core';
import { LedgerService } from '../../ledger/services/ledger.service';

const log = logger.create('EditTaskModal');

export interface EditTaskModalProps {
  isOpen: boolean;
  task: QueueTask | null;
  onClose: () => void;
  onUpdated: () => void;
  onDeleted: () => void;
}

export const EditTaskModal: Component<EditTaskModalProps> = (props) => {
  // Form fields
  const [title, setTitle] = createSignal('');
  const [description, setDescription] = createSignal('');
  const [duration, setDuration] = createSignal(25);
  const [priority, setPriority] = createSignal<TaskPriority>('medium');
  const [dueDate, setDueDate] = createSignal('');
  const [isFrog, setIsFrog] = createSignal(false);
  const [tags, setTags] = createSignal<string[]>([]);
  const [tagInput, setTagInput] = createSignal('');
  // Note: mentions are now stored inline in the title using @[Name](id) syntax

  // State signals
  const [isSubmitting, setIsSubmitting] = createSignal(false);
  const [error, setError] = createSignal<string | null>(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = createSignal(false);
  const [isDeleting, setIsDeleting] = createSignal(false);
  const [showPriorityDropdown, setShowPriorityDropdown] = createSignal(false);
  const [dropdownPos, setDropdownPos] = createSignal({ x: 0, y: 0 });

  let priorityButtonRef: HTMLButtonElement | undefined;

  // Populate form when modal opens with task data
  createEffect(() => {
    if (props.isOpen && props.task) {
      setTitle(props.task.title);
      setDescription(props.task.description || '');
      setDuration(props.task.duration);
      setPriority(props.task.priority);
      setDueDate(props.task.dueDate || '');
      setIsFrog(props.task.isFrog);
      setTags(props.task.tags || []);
      setTagInput('');

      // Reset UI state
      setError(null);
      setShowDeleteConfirm(false);
      setShowPriorityDropdown(false);
    }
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

  const handleAddTag = (tag: string) => {
    const trimmed = tag.trim().toLowerCase();
    if (trimmed && !tags().includes(trimmed)) {
      setTags([...tags(), trimmed]);
    }
    setTagInput('');
  };

  const handleRemoveTag = (tag: string) => {
    setTags(tags().filter((t) => t !== tag));
  };

  const handleUpdate = async () => {
    const taskTitle = title().trim();
    if (!taskTitle) {
      setError('Title is required');
      return;
    }

    if (!props.task) return;

    setIsSubmitting(true);
    setError(null);

    try {
      // Parse mentions from title text
      const entries = await LedgerService.getAllEntries();
      const parsedMentions = parseMentions(taskTitle, entries);
      const mentionsData =
        parsedMentions.length > 0
          ? parsedMentions.map((m) => ({ entryId: m.entryId, entryName: m.entryName }))
          : undefined;

      await QueueService.updateTask(props.task.id, {
        title: taskTitle,
        description: description().trim() || undefined,
        duration: duration(),
        priority: priority(),
        dueDate: dueDate() || undefined,
        isFrog: isFrog(),
        tags: tags().length > 0 ? tags() : undefined,
        mentions: mentionsData,
      });

      log.info(`Updated task: ${taskTitle}`);
      props.onUpdated();
    } catch (err) {
      log.error('Failed to update task', err);
      setError('Failed to update task. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!props.task) return;

    setIsDeleting(true);
    try {
      await QueueService.deleteTask(props.task.id);
      log.info(`Deleted task: ${props.task.title}`);
      props.onDeleted();
    } catch (err) {
      log.error('Failed to delete task', err);
      setError('Failed to delete task. Please try again.');
    } finally {
      setIsDeleting(false);
      setShowDeleteConfirm(false);
    }
  };

  const handleKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      if (showDeleteConfirm()) {
        setShowDeleteConfirm(false);
      } else if (showPriorityDropdown()) {
        setShowPriorityDropdown(false);
      } else {
        props.onClose();
      }
    }
  };

  // Common input styles
  const inputStyle = {
    width: '100%',
    padding: tempoDesign.spacing.md,
    background: tempoDesign.colors.background,
    border: `1px solid ${tempoDesign.colors.input}`,
    'border-radius': tempoDesign.radius.md,
    'font-size': tempoDesign.typography.sizes.sm,
    'font-family': tempoDesign.typography.fontFamily,
    color: tempoDesign.colors.foreground,
    outline: 'none',
  };

  const labelStyle = {
    display: 'block',
    'margin-bottom': tempoDesign.spacing.sm,
    'font-size': tempoDesign.typography.sizes.sm,
    'font-weight': tempoDesign.typography.weights.medium,
    color: tempoDesign.colors.foreground,
  };

  return (
    <Show when={props.isOpen && props.task}>
      <Portal>
        {/* Backdrop */}
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0, 0, 0, 0.6)',
            'backdrop-filter': 'blur(4px)',
            'z-index': 10000,
            display: 'flex',
            'align-items': 'center',
            'justify-content': 'center',
            padding: tempoDesign.spacing.lg,
          }}
          onClick={(e) => {
            if (e.target === e.currentTarget) props.onClose();
          }}
          onKeyDown={handleKeyDown}
        >
          {/* Modal */}
          <div
            style={{
              width: '100%',
              'max-width': '480px',
              'max-height': '90vh',
              overflow: 'auto',
              background: tempoDesign.colors.card,
              border: `1px solid ${tempoDesign.colors.cardBorder}`,
              'border-radius': tempoDesign.radius.xl,
              'box-shadow': tempoDesign.shadows.lg,
            }}
            role="dialog"
            aria-modal="true"
            aria-labelledby="edit-task-title"
          >
            {/* Header */}
            <div
              style={{
                display: 'flex',
                'align-items': 'center',
                'justify-content': 'space-between',
                padding: tempoDesign.spacing.lg,
                'border-bottom': `1px solid ${tempoDesign.colors.cardBorder}`,
              }}
            >
              <h2
                id="edit-task-title"
                style={{
                  margin: 0,
                  'font-size': tempoDesign.typography.sizes.lg,
                  'font-weight': tempoDesign.typography.weights.semibold,
                  color: tempoDesign.colors.foreground,
                }}
              >
                Edit Task
              </h2>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => props.onClose()}
                aria-label="Close"
              >
                <X size={20} />
              </Button>
            </div>

            {/* Content */}
            <div
              style={{
                padding: tempoDesign.spacing.lg,
                display: 'flex',
                'flex-direction': 'column',
                gap: tempoDesign.spacing.xl,
              }}
            >
              {/* Title input with mentions */}
              <div>
                <label for="task-title" style={labelStyle}>
                  Title *
                </label>
                <LedgerMentionInput
                  value={title()}
                  onChange={setTitle}
                  placeholder="Task title (use @ to mention entries)"
                  disabled={isSubmitting()}
                  usePortal={true}
                />
              </div>

              {/* Description textarea */}
              <div>
                <label for="task-description" style={labelStyle}>
                  Description
                </label>
                <textarea
                  id="task-description"
                  value={description()}
                  onInput={(e) => setDescription(e.currentTarget.value)}
                  placeholder="Optional notes or details..."
                  disabled={isSubmitting()}
                  rows={3}
                  style={{
                    ...inputStyle,
                    resize: 'vertical',
                    'min-height': '72px',
                  }}
                  maxLength={2000}
                />
              </div>

              {/* Options row: Duration, Priority, Due date */}
              <div
                style={{
                  display: 'flex',
                  'align-items': 'flex-end',
                  gap: tempoDesign.spacing.lg,
                  'flex-wrap': 'wrap',
                }}
              >
                {/* Duration */}
                <div>
                  <label style={labelStyle}>Duration</label>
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
                </div>

                {/* Priority dropdown */}
                <div>
                  <label style={labelStyle}>Priority</label>
                  <button
                    ref={priorityButtonRef}
                    type="button"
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
                          'z-index': 10000,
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
                <div>
                  <label style={labelStyle}>Due Date</label>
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
                </div>
              </div>

              {/* Frog toggle */}
              <div
                style={{
                  display: 'flex',
                  'align-items': 'center',
                  gap: tempoDesign.spacing.sm,
                  padding: tempoDesign.spacing.md,
                  background: isFrog() ? tempoDesign.colors.frogBg : tempoDesign.colors.secondary,
                  'border-radius': tempoDesign.radius.lg,
                  border: isFrog()
                    ? `1px solid ${tempoDesign.colors.frog}`
                    : '1px solid transparent',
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
                <div style={{ flex: 1 }}>
                  <span
                    style={{
                      'font-size': tempoDesign.typography.sizes.sm,
                      color: isFrog() ? tempoDesign.colors.frog : tempoDesign.colors.foreground,
                      'font-weight': isFrog() ? '600' : '500',
                      'user-select': 'none',
                    }}
                  >
                    Eat the Frog
                  </span>
                  <p
                    style={{
                      margin: `${tempoDesign.spacing.xs} 0 0 0`,
                      'font-size': tempoDesign.typography.sizes.xs,
                      color: tempoDesign.colors.mutedForeground,
                    }}
                  >
                    Mark as your most important/dreaded task to tackle first
                  </p>
                </div>
              </div>

              {/* Tags section */}
              <div>
                <label style={labelStyle}>
                  <div
                    style={{
                      display: 'flex',
                      'align-items': 'center',
                      gap: '6px',
                    }}
                  >
                    <Tag size={14} color={tempoDesign.colors.mutedForeground} />
                    Tags
                  </div>
                </label>
                <div
                  style={{
                    padding: tempoDesign.spacing.md,
                    background: tempoDesign.colors.muted,
                    'border-radius': tempoDesign.radius.md,
                  }}
                >
                  {/* Existing tags */}
                  <Show when={tags().length > 0}>
                    <div style={{ 'margin-bottom': tempoDesign.spacing.sm }}>
                      <TagChipGroup tags={tags()} onRemove={handleRemoveTag} size="sm" />
                    </div>
                  </Show>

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
                    existingTags={tags()}
                    placeholder="Add a tag..."
                    disabled={isSubmitting()}
                  />
                </div>
              </div>

              {/* Delete Confirmation */}
              <Show when={showDeleteConfirm()}>
                <div
                  style={{
                    padding: tempoDesign.spacing.md,
                    background: `${tempoDesign.colors.destructive}15`,
                    border: `1px solid ${tempoDesign.colors.destructive}40`,
                    'border-radius': tempoDesign.radius.lg,
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      'align-items': 'center',
                      gap: tempoDesign.spacing.sm,
                      'margin-bottom': tempoDesign.spacing.md,
                    }}
                  >
                    <Warning size={20} color={tempoDesign.colors.destructive} weight="duotone" />
                    <span
                      style={{
                        'font-size': tempoDesign.typography.sizes.sm,
                        'font-weight': tempoDesign.typography.weights.semibold,
                        color: tempoDesign.colors.destructive,
                      }}
                    >
                      Delete this task?
                    </span>
                  </div>
                  <p
                    style={{
                      margin: `0 0 ${tempoDesign.spacing.md} 0`,
                      'font-size': tempoDesign.typography.sizes.sm,
                      color: tempoDesign.colors.mutedForeground,
                    }}
                  >
                    This will permanently delete "{props.task?.title}". This action cannot be
                    undone.
                  </p>
                  <div
                    style={{
                      display: 'flex',
                      gap: tempoDesign.spacing.sm,
                      'justify-content': 'flex-end',
                    }}
                  >
                    <Button
                      variant="ghost"
                      onClick={() => setShowDeleteConfirm(false)}
                      disabled={isDeleting()}
                    >
                      Cancel
                    </Button>
                    <Button
                      variant="outline"
                      onClick={handleDelete}
                      disabled={isDeleting()}
                      style={{
                        color: tempoDesign.colors.destructive,
                        'border-color': tempoDesign.colors.destructive,
                      }}
                    >
                      <Trash size={14} />
                      {isDeleting() ? 'Deleting...' : 'Delete Task'}
                    </Button>
                  </div>
                </div>
              </Show>

              {/* Error */}
              <Show when={error()}>
                <p
                  style={{
                    margin: 0,
                    padding: tempoDesign.spacing.md,
                    background: `${tempoDesign.colors.destructive}15`,
                    border: `1px solid ${tempoDesign.colors.destructive}40`,
                    'border-radius': tempoDesign.radius.md,
                    'font-size': tempoDesign.typography.sizes.sm,
                    color: tempoDesign.colors.destructive,
                  }}
                >
                  {error()}
                </p>
              </Show>
            </div>

            {/* Footer */}
            <div
              style={{
                display: 'flex',
                'justify-content': 'space-between',
                'align-items': 'center',
                padding: tempoDesign.spacing.lg,
                'border-top': `1px solid ${tempoDesign.colors.cardBorder}`,
              }}
            >
              {/* Delete button on the left */}
              <Show when={!showDeleteConfirm()}>
                <Button
                  variant="ghost"
                  onClick={() => setShowDeleteConfirm(true)}
                  disabled={isSubmitting()}
                  style={{ color: tempoDesign.colors.destructive }}
                >
                  <Trash size={14} />
                  Delete
                </Button>
              </Show>
              <Show when={showDeleteConfirm()}>
                <div />
              </Show>

              {/* Cancel and Save on the right */}
              <div style={{ display: 'flex', gap: tempoDesign.spacing.sm }}>
                <Button variant="ghost" onClick={props.onClose} disabled={isSubmitting()}>
                  Cancel
                </Button>
                <Button
                  variant="default"
                  onClick={handleUpdate}
                  disabled={isSubmitting() || !title().trim()}
                >
                  {isSubmitting() ? 'Saving...' : 'Save Changes'}
                </Button>
              </div>
            </div>
          </div>
        </div>
      </Portal>
    </Show>
  );
};
