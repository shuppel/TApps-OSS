/**
 * MobileAddTaskForm - Full-screen add task form for mobile
 *
 * Provides an optimized, full-screen interface for adding tasks on mobile devices.
 * Replaces the inline QuickAddTask on mobile for better UX.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Component, createSignal, Show, For } from 'solid-js';
import { Portal } from 'solid-js/web';
import { X, Clock, CalendarBlank, Tag, Lightning } from 'phosphor-solid';
import { tempoDesign } from '../../theme/tempo-design';
import { NeoCheckbox } from '../../ui/neo-checkbox';
import { NeoNumberInput } from '../../ui/neo-number-input';
import type { TaskPriority } from '../../lib/types';
import { PRIORITY_CONFIG, PRIORITY_ORDER } from '../types';
import { haptics } from '../../../../lib/haptics';

interface MobileAddTaskFormProps {
  isOpen: boolean;
  onClose: () => void;
  onAdd: (task: {
    title: string;
    duration: number;
    priority: TaskPriority;
    isFrog: boolean;
    dueDate?: string;
    tags?: string[];
  }) => Promise<void>;
  defaultDuration?: number;
}

export const MobileAddTaskForm: Component<MobileAddTaskFormProps> = (props) => {
  const [title, setTitle] = createSignal('');
  const [duration, setDuration] = createSignal(props.defaultDuration || 25);
  const [priority, setPriority] = createSignal<TaskPriority>('medium');
  const [isFrog, setIsFrog] = createSignal(false);
  const [dueDate, setDueDate] = createSignal('');
  const [tagInput, setTagInput] = createSignal('');
  const [tags, setTags] = createSignal<string[]>([]);
  const [isSubmitting, setIsSubmitting] = createSignal(false);

  const handleAddTag = () => {
    const tag = tagInput().trim().toLowerCase();
    if (tag && !tags().includes(tag)) {
      setTags([...tags(), tag]);
      setTagInput('');
      haptics.light();
    }
  };

  const handleRemoveTag = (tagToRemove: string) => {
    setTags(tags().filter((t) => t !== tagToRemove));
    haptics.light();
  };

  const handleSubmit = async () => {
    const titleText = title().trim();
    if (!titleText) return;

    setIsSubmitting(true);
    try {
      await props.onAdd({
        title: titleText,
        duration: duration(),
        priority: priority(),
        isFrog: isFrog(),
        dueDate: dueDate() || undefined,
        tags: tags().length > 0 ? tags() : undefined,
      });

      // Reset form
      setTitle('');
      setDuration(props.defaultDuration || 25);
      setPriority('medium');
      setIsFrog(false);
      setDueDate('');
      setTags([]);
      setTagInput('');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Show when={props.isOpen}>
      <Portal>
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: tempoDesign.colors.background,
            'z-index': 10000,
            display: 'flex',
            'flex-direction': 'column',
          }}
        >
          {/* Header */}
          <div
            style={{
              display: 'flex',
              'align-items': 'center',
              'justify-content': 'space-between',
              padding: 'calc(12px + env(safe-area-inset-top, 0px)) 16px 12px',
              'border-bottom': `1px solid ${tempoDesign.colors.border}`,
            }}
          >
            <h2
              style={{
                margin: 0,
                'font-size': tempoDesign.typography.sizes.lg,
                'font-weight': tempoDesign.typography.weights.semibold,
                color: tempoDesign.colors.foreground,
              }}
            >
              Add Task
            </h2>
            <button
              onClick={() => props.onClose()}
              style={{
                display: 'flex',
                'align-items': 'center',
                'justify-content': 'center',
                width: '40px',
                height: '40px',
                'border-radius': tempoDesign.radius.md,
                border: 'none',
                background: 'transparent',
                color: tempoDesign.colors.mutedForeground,
                cursor: 'pointer',
              }}
            >
              <X size={24} />
            </button>
          </div>

          {/* Scrollable Content */}
          <div
            style={{
              flex: 1,
              overflow: 'auto',
              padding: '16px',
            }}
          >
            {/* Task Title Input */}
            <div style={{ 'margin-bottom': '20px' }}>
              <label
                style={{
                  display: 'block',
                  'font-size': tempoDesign.typography.sizes.sm,
                  'font-weight': tempoDesign.typography.weights.medium,
                  color: tempoDesign.colors.foreground,
                  'margin-bottom': '8px',
                }}
              >
                Task
              </label>
              <textarea
                value={title()}
                onInput={(e) => setTitle(e.currentTarget.value)}
                placeholder="What needs to be done?"
                rows={3}
                style={{
                  width: '100%',
                  padding: '12px',
                  'border-radius': tempoDesign.radius.md,
                  border: `1px solid ${tempoDesign.colors.border}`,
                  background: tempoDesign.colors.card,
                  color: tempoDesign.colors.foreground,
                  'font-size': tempoDesign.typography.sizes.base,
                  'font-family': 'inherit',
                  resize: 'none',
                }}
              />
            </div>

            {/* Duration */}
            <div style={{ 'margin-bottom': '20px' }}>
              <label
                style={{
                  display: 'flex',
                  'align-items': 'center',
                  gap: '8px',
                  'font-size': tempoDesign.typography.sizes.sm,
                  'font-weight': tempoDesign.typography.weights.medium,
                  color: tempoDesign.colors.foreground,
                  'margin-bottom': '8px',
                }}
              >
                <Clock size={16} />
                Duration
              </label>
              <NeoNumberInput
                value={duration()}
                onChange={setDuration}
                min={5}
                max={480}
                step={5}
                suffix="min"
              />
            </div>

            {/* Priority */}
            <div style={{ 'margin-bottom': '20px' }}>
              <label
                style={{
                  display: 'flex',
                  'align-items': 'center',
                  gap: '8px',
                  'font-size': tempoDesign.typography.sizes.sm,
                  'font-weight': tempoDesign.typography.weights.medium,
                  color: tempoDesign.colors.foreground,
                  'margin-bottom': '8px',
                }}
              >
                Priority
              </label>
              <div style={{ display: 'flex', gap: '8px' }}>
                <For each={PRIORITY_ORDER}>
                  {(p) => {
                    const config = PRIORITY_CONFIG[p];
                    const isSelected = () => priority() === p;
                    return (
                      <button
                        type="button"
                        onClick={() => {
                          setPriority(p);
                          haptics.light();
                        }}
                        style={{
                          flex: 1,
                          padding: '10px',
                          'border-radius': tempoDesign.radius.md,
                          border: `2px solid ${isSelected() ? config.color : tempoDesign.colors.border}`,
                          background: isSelected() ? `${config.color}20` : tempoDesign.colors.card,
                          color: isSelected() ? config.color : tempoDesign.colors.foreground,
                          'font-size': tempoDesign.typography.sizes.sm,
                          'font-weight': isSelected()
                            ? tempoDesign.typography.weights.semibold
                            : tempoDesign.typography.weights.normal,
                          cursor: 'pointer',
                        }}
                      >
                        {config.label}
                      </button>
                    );
                  }}
                </For>
              </div>
            </div>

            {/* Due Date */}
            <div style={{ 'margin-bottom': '20px' }}>
              <label
                style={{
                  display: 'flex',
                  'align-items': 'center',
                  gap: '8px',
                  'font-size': tempoDesign.typography.sizes.sm,
                  'font-weight': tempoDesign.typography.weights.medium,
                  color: tempoDesign.colors.foreground,
                  'margin-bottom': '8px',
                }}
              >
                <CalendarBlank size={16} />
                Due Date (optional)
              </label>
              <input
                type="date"
                value={dueDate()}
                onInput={(e) => setDueDate(e.currentTarget.value)}
                style={{
                  width: '100%',
                  padding: '12px',
                  'border-radius': tempoDesign.radius.md,
                  border: `1px solid ${tempoDesign.colors.border}`,
                  background: tempoDesign.colors.card,
                  color: tempoDesign.colors.foreground,
                  'font-size': tempoDesign.typography.sizes.base,
                }}
              />
            </div>

            {/* Tags */}
            <div style={{ 'margin-bottom': '20px' }}>
              <label
                style={{
                  display: 'flex',
                  'align-items': 'center',
                  gap: '8px',
                  'font-size': tempoDesign.typography.sizes.sm,
                  'font-weight': tempoDesign.typography.weights.medium,
                  color: tempoDesign.colors.foreground,
                  'margin-bottom': '8px',
                }}
              >
                <Tag size={16} />
                Tags
              </label>
              <div style={{ display: 'flex', gap: '8px', 'margin-bottom': '8px' }}>
                <input
                  type="text"
                  value={tagInput()}
                  onInput={(e) => setTagInput(e.currentTarget.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddTag();
                    }
                  }}
                  placeholder="Add a tag"
                  style={{
                    flex: 1,
                    padding: '12px',
                    'border-radius': tempoDesign.radius.md,
                    border: `1px solid ${tempoDesign.colors.border}`,
                    background: tempoDesign.colors.card,
                    color: tempoDesign.colors.foreground,
                    'font-size': tempoDesign.typography.sizes.base,
                  }}
                />
                <button
                  type="button"
                  onClick={handleAddTag}
                  disabled={!tagInput().trim()}
                  style={{
                    padding: '12px 16px',
                    'border-radius': tempoDesign.radius.md,
                    border: 'none',
                    background: tagInput().trim()
                      ? tempoDesign.colors.primary
                      : tempoDesign.colors.muted,
                    color: 'white',
                    'font-size': tempoDesign.typography.sizes.sm,
                    cursor: tagInput().trim() ? 'pointer' : 'not-allowed',
                  }}
                >
                  Add
                </button>
              </div>
              <Show when={tags().length > 0}>
                <div style={{ display: 'flex', 'flex-wrap': 'wrap', gap: '6px' }}>
                  <For each={tags()}>
                    {(tag) => (
                      <span
                        style={{
                          display: 'inline-flex',
                          'align-items': 'center',
                          gap: '4px',
                          padding: '4px 8px',
                          'border-radius': tempoDesign.radius.sm,
                          background: tempoDesign.colors.secondary,
                          color: tempoDesign.colors.foreground,
                          'font-size': tempoDesign.typography.sizes.xs,
                        }}
                      >
                        #{tag}
                        <button
                          type="button"
                          onClick={() => handleRemoveTag(tag)}
                          style={{
                            display: 'flex',
                            'align-items': 'center',
                            'justify-content': 'center',
                            width: '16px',
                            height: '16px',
                            padding: 0,
                            border: 'none',
                            background: 'transparent',
                            color: tempoDesign.colors.mutedForeground,
                            cursor: 'pointer',
                          }}
                        >
                          <X size={12} />
                        </button>
                      </span>
                    )}
                  </For>
                </div>
              </Show>
            </div>

            {/* Frog Toggle */}
            <div
              style={{
                display: 'flex',
                'align-items': 'center',
                'justify-content': 'space-between',
                padding: '12px',
                'border-radius': tempoDesign.radius.md,
                background: tempoDesign.colors.card,
                border: `1px solid ${tempoDesign.colors.border}`,
              }}
            >
              <div style={{ display: 'flex', 'align-items': 'center', gap: '8px' }}>
                <Lightning size={20} weight="fill" color={tempoDesign.colors.frog} />
                <div>
                  <div
                    style={{
                      'font-size': tempoDesign.typography.sizes.sm,
                      'font-weight': tempoDesign.typography.weights.medium,
                      color: tempoDesign.colors.foreground,
                    }}
                  >
                    This is a Frog
                  </div>
                  <div
                    style={{
                      'font-size': tempoDesign.typography.sizes.xs,
                      color: tempoDesign.colors.mutedForeground,
                    }}
                  >
                    Do this first thing in the morning
                  </div>
                </div>
              </div>
              <NeoCheckbox checked={isFrog()} onChange={setIsFrog} size="lg" />
            </div>
          </div>

          {/* Footer with Add Button */}
          <div
            style={{
              padding: '12px 16px calc(12px + 68px + env(safe-area-inset-bottom, 0px))',
              'border-top': `1px solid ${tempoDesign.colors.border}`,
              background: tempoDesign.colors.card,
            }}
          >
            <button
              type="button"
              onClick={handleSubmit}
              disabled={!title().trim() || isSubmitting()}
              style={{
                width: '100%',
                padding: '14px',
                'border-radius': tempoDesign.radius.md,
                border: 'none',
                background:
                  title().trim() && !isSubmitting()
                    ? tempoDesign.colors.primary
                    : tempoDesign.colors.muted,
                color: 'white',
                'font-size': tempoDesign.typography.sizes.base,
                'font-weight': tempoDesign.typography.weights.semibold,
                cursor: title().trim() && !isSubmitting() ? 'pointer' : 'not-allowed',
                opacity: title().trim() && !isSubmitting() ? 1 : 0.6,
              }}
            >
              {isSubmitting() ? 'Adding...' : 'Add Task'}
            </button>
          </div>
        </div>
      </Portal>
    </Show>
  );
};

export default MobileAddTaskForm;
