/**
 * WorkBlockCard - Displays a work block (story) with expandable tasks
 * Supports inline editing of tasks and block removal.
 */
import { Show, For, createSignal } from 'solid-js';
import { Timer, Trash, CaretDown, CaretUp, Pencil } from 'phosphor-solid';
import { Input } from '../../ui/input';
import { NeoNumberInput } from '../../ui/neo-number-input';
import { tempoDesign } from '../../theme/tempo-design';
import type { ProcessedStory } from '../../lib/types';
import { TagChipGroup, MentionChipGroup } from '../../shared';
import { extractTagNames, extractSimpleMentionNames } from '../../your-tempo/utils/extraction';

/** Convert string names to MentionChipGroup format */
const toMentionChips = (names: string[]) => names.map((n) => ({ entryId: '', entryName: n }));
import { TaskEditRow, TaskActionButtons } from './InlineEdit';

interface WorkBlockCardProps {
  story: ProcessedStory;
  duration: number;
  isExpanded: boolean;
  onToggleExpand: () => void;
  onDurationChange: (duration: number) => void;
  onRemoveStory: () => void;
  onUpdateTask: (
    taskIndex: number,
    updates: {
      title?: string;
      duration?: number;
      isFrog?: boolean;
      mentions?: Array<{ entryId: string; entryName: string }>;
    }
  ) => void;
  onRemoveTask: (taskIndex: number) => void;
  onUpdateStory?: (updates: { title?: string; projectType?: string; category?: string }) => void;
}

const extractFromStory = (
  story: ProcessedStory,
  extractor: (text: string) => string[]
): string[] => {
  const results = new Set<string>();
  [story.title, story.summary, ...story.tasks.map((t) => t.title)]
    .filter(Boolean)
    .forEach((text) => extractor(text!).forEach((item) => results.add(item)));
  return Array.from(results);
};

const getStoryTags = (story: ProcessedStory): string[] => {
  const tags = extractFromStory(story, extractTagNames);
  if (story.projectType && story.projectType !== 'Default Project') {
    tags.push(story.projectType.toLowerCase());
  }
  return tags;
};

const getStoryMentions = (story: ProcessedStory) =>
  extractFromStory(story, extractSimpleMentionNames);

export const WorkBlockCard = (props: WorkBlockCardProps) => {
  const [editingTaskIndex, setEditingTaskIndex] = createSignal<number | null>(null);
  const [editTitle, setEditTitle] = createSignal('');
  const [editDuration, setEditDuration] = createSignal(0);
  const [editingStoryTitle, setEditingStoryTitle] = createSignal(false);
  const [editStoryTitle, setEditStoryTitle] = createSignal('');

  const hasFrog = () => props.story.tasks.some((t) => t.isFrog);
  const storyTags = () => getStoryTags(props.story);
  const storyMentions = () => getStoryMentions(props.story);

  const startEditingStoryTitle = () => {
    setEditStoryTitle(props.story.title);
    setEditingStoryTitle(true);
  };

  const saveStoryTitle = () => {
    const newTitle = editStoryTitle().trim();
    if (newTitle && newTitle !== props.story.title) {
      props.onUpdateStory?.({ title: newTitle });
    }
    setEditingStoryTitle(false);
  };

  const cancelStoryTitleEdit = () => {
    setEditingStoryTitle(false);
  };

  const startEditing = (taskIndex: number) => {
    const task = props.story.tasks[taskIndex];
    setEditTitle(task.title);
    setEditDuration(task.duration);
    setEditingTaskIndex(taskIndex);
  };

  const saveEdit = (
    title: string,
    duration: number,
    mentions?: Array<{ entryId: string; entryName: string }>
  ) => {
    const idx = editingTaskIndex();
    if (idx !== null) {
      props.onUpdateTask(idx, { title, duration, mentions });
      setEditingTaskIndex(null);
    }
  };

  const cancelEdit = () => setEditingTaskIndex(null);

  const isEditingTask = (taskIndex: number) => editingTaskIndex() === taskIndex;

  return (
    <div
      style={{
        background: tempoDesign.colors.card,
        border: `1px solid ${tempoDesign.colors.border}`,
        'border-left': hasFrog()
          ? `3px solid ${tempoDesign.colors.frog}`
          : `1px solid ${tempoDesign.colors.border}`,
        'border-radius': '12px',
        overflow: 'hidden',
      }}
    >
      {/* Block Header */}
      <div
        onClick={() => props.onToggleExpand?.()}
        style={{
          display: 'flex',
          'align-items': 'center',
          'justify-content': 'space-between',
          padding: '16px 20px',
          cursor: 'pointer',
        }}
      >
        <div
          style={{
            display: 'flex',
            'align-items': 'center',
            gap: '12px',
            flex: 1,
            'min-width': 0,
          }}
        >
          <Show
            when={editingStoryTitle()}
            fallback={
              <>
                <h3
                  style={{
                    'font-size': '15px',
                    'font-weight': '600',
                    color: tempoDesign.colors.foreground,
                    margin: 0,
                    'white-space': 'nowrap',
                    overflow: 'hidden',
                    'text-overflow': 'ellipsis',
                    flex: 1,
                  }}
                >
                  {props.story.title}
                </h3>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    startEditingStoryTitle();
                  }}
                  style={{
                    display: 'flex',
                    'align-items': 'center',
                    'justify-content': 'center',
                    width: '20px',
                    height: '20px',
                    border: 'none',
                    background: 'transparent',
                    color: tempoDesign.colors.mutedForeground,
                    'border-radius': '4px',
                    cursor: 'pointer',
                    opacity: 0.6,
                    transition: 'opacity 0.15s, color 0.15s',
                    'flex-shrink': 0,
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.opacity = '1';
                    e.currentTarget.style.color = tempoDesign.colors.primary;
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.opacity = '0.6';
                    e.currentTarget.style.color = tempoDesign.colors.mutedForeground;
                  }}
                  title="Edit work block title"
                >
                  <Pencil size={12} />
                </button>
              </>
            }
          >
            <Input
              value={editStoryTitle()}
              onInput={(e) => setEditStoryTitle(e.currentTarget.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  saveStoryTitle();
                } else if (e.key === 'Escape') {
                  cancelStoryTitleEdit();
                }
              }}
              onBlur={saveStoryTitle}
              style={{ flex: 1, 'font-size': '15px', 'font-weight': '600' }}
              autofocus
            />
          </Show>
          <Show when={hasFrog()}>
            <span
              style={{
                'font-size': '11px',
                'font-weight': '600',
                color: tempoDesign.colors.frog,
                background: `${tempoDesign.colors.frog}15`,
                padding: '2px 8px',
                'border-radius': '4px',
                'flex-shrink': 0,
              }}
            >
              FROG
            </span>
          </Show>
          <Show when={storyTags().length > 0}>
            <div style={{ 'flex-shrink': 0 }}>
              <TagChipGroup tags={storyTags()} size="sm" />
            </div>
          </Show>
          <Show when={storyMentions().length > 0}>
            <MentionChipGroup mentions={toMentionChips(storyMentions())} size="sm" />
          </Show>
        </div>

        <div style={{ display: 'flex', 'align-items': 'center', gap: '16px', 'flex-shrink': 0 }}>
          <div style={{ display: 'flex', 'align-items': 'center', gap: '12px' }}>
            <span style={{ 'font-size': '13px', color: tempoDesign.colors.mutedForeground }}>
              {props.story.tasks.length} task{props.story.tasks.length > 1 ? 's' : ''}
            </span>
            <div
              style={{ display: 'flex', 'align-items': 'center', gap: '4px' }}
              onClick={(e) => e.stopPropagation()}
            >
              <Timer size={14} color={tempoDesign.colors.mutedForeground} />
              <NeoNumberInput
                value={props.duration}
                onChange={props.onDurationChange}
                min={1}
                max={480}
                width="48px"
                suffix="min"
                aria-label={`Duration for ${props.story.title}`}
              />
            </div>
          </div>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              props.onRemoveStory();
            }}
            style={{
              display: 'flex',
              'align-items': 'center',
              'justify-content': 'center',
              width: '24px',
              height: '24px',
              border: 'none',
              background: 'transparent',
              color: tempoDesign.colors.mutedForeground,
              'border-radius': '4px',
              cursor: 'pointer',
              opacity: 0.6,
              transition: 'opacity 0.15s, color 0.15s',
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.opacity = '1';
              e.currentTarget.style.color = tempoDesign.colors.destructive;
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.opacity = '0.6';
              e.currentTarget.style.color = tempoDesign.colors.mutedForeground;
            }}
            title="Remove this work block"
          >
            <Trash size={14} />
          </button>

          <Show
            when={props.isExpanded}
            fallback={<CaretDown size={16} color={tempoDesign.colors.mutedForeground} />}
          >
            <CaretUp size={16} color={tempoDesign.colors.mutedForeground} />
          </Show>
        </div>
      </div>

      {/* Expanded Tasks */}
      <Show when={props.isExpanded}>
        <div
          style={{
            padding: '0 20px 16px',
            'border-top': `1px solid ${tempoDesign.colors.border}`,
          }}
        >
          <Show when={props.story.summary}>
            <p
              style={{
                'font-size': '13px',
                color: tempoDesign.colors.mutedForeground,
                margin: '12px 0',
                'font-style': 'italic',
              }}
            >
              {props.story.summary}
            </p>
          </Show>

          <ul
            style={{
              margin: '12px 0 0 0',
              padding: 0,
              'list-style': 'none',
              display: 'flex',
              'flex-direction': 'column',
              gap: '8px',
            }}
          >
            <For each={props.story.tasks}>
              {(task, taskIndex) => {
                const taskTags = () => extractTagNames(task.title || '');
                // Use AI-extracted mentions if available, otherwise extract from title
                const taskMentions = () => {
                  if (task.mentions && task.mentions.length > 0) {
                    return task.mentions;
                  }
                  // Fallback: extract mentions from title on-the-fly
                  const extractedNames = extractSimpleMentionNames(task.title || '');
                  return extractedNames.map((name: string) => ({ entryId: '', entryName: name }));
                };

                return (
                  <li>
                    <Show when={isEditingTask(taskIndex())}>
                      <TaskEditRow
                        title={editTitle()}
                        duration={editDuration()}
                        mentions={task.mentions}
                        onSave={saveEdit}
                        onCancel={cancelEdit}
                      />
                    </Show>

                    <Show when={!isEditingTask(taskIndex())}>
                      <div
                        style={{
                          display: 'flex',
                          'align-items': 'center',
                          gap: '10px',
                          padding: '8px 12px',
                          background: tempoDesign.colors.secondary,
                          'border-radius': '8px',
                          'flex-wrap': 'wrap',
                        }}
                      >
                        <div
                          style={{
                            width: '6px',
                            height: '6px',
                            'border-radius': '50%',
                            background: task.isFrog
                              ? tempoDesign.colors.frog
                              : tempoDesign.colors.mutedForeground,
                            'flex-shrink': 0,
                          }}
                        />
                        <span
                          style={{
                            flex: 1,
                            'font-size': '13px',
                            color: tempoDesign.colors.foreground,
                            'font-weight': task.isFrog ? '500' : '400',
                          }}
                        >
                          {task.title}
                        </span>
                        <Show when={taskTags().length > 0}>
                          <TagChipGroup tags={taskTags()} size="sm" />
                        </Show>
                        <Show when={taskMentions().length > 0}>
                          <MentionChipGroup mentions={taskMentions()} size="sm" />
                        </Show>
                        <Show when={task.duration > 0}>
                          <span
                            style={{
                              'font-size': '12px',
                              'font-family': tempoDesign.typography.monoFamily,
                              color: tempoDesign.colors.mutedForeground,
                            }}
                          >
                            {task.duration}m
                          </span>
                        </Show>
                        <TaskActionButtons
                          class="task-inline-actions"
                          onEdit={() => startEditing(taskIndex())}
                          onDelete={() => props.onRemoveTask(taskIndex())}
                          onToggleFrog={() =>
                            props.onUpdateTask(taskIndex(), { isFrog: !task.isFrog })
                          }
                          isFrog={task.isFrog}
                        />
                      </div>
                    </Show>
                  </li>
                );
              }}
            </For>
          </ul>
        </div>
      </Show>
    </div>
  );
};
