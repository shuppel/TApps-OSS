// /features/brain-dump/components/StoryCard.tsx
// Solid.js component
import { Show, For, createSignal, type JSX } from 'solid-js';
import { Badge } from '../../ui/badge';
import {
  Clock,
  Info,
  Code,
  FileText,
  Users,
  CalendarBlank,
  ChatCircle,
  Pencil,
  MagnifyingGlass,
  Gear,
  Envelope,
  PresentationChart,
  LightbulbFilament,
  FolderOpen,
  Trash,
  Check,
  X,
} from 'phosphor-solid';
import { Input } from '../../ui/input';
import { NeoNumberInput } from '../../ui/neo-number-input';
import type { ProcessedStory, ProcessedTask } from '../types';
import { DifficultyBadge } from './DifficultyBadge';
import { tempoDesign } from '../../theme/tempo-design';

/**
 * Maps project types and categories to Phosphor icons
 * Replaces emoji icons with proper SVG icons
 */
const getStoryIcon = (projectType?: string, category?: string): JSX.Element => {
  const iconProps = {
    size: 20,
    weight: 'duotone' as const,
    color: tempoDesign.colors.primary,
  };

  // Map by project type first
  const typeMap: Record<string, JSX.Element> = {
    development: <Code {...iconProps} />,
    design: <Pencil {...iconProps} />,
    documentation: <FileText {...iconProps} />,
    meeting: <Users {...iconProps} />,
    communication: <ChatCircle {...iconProps} />,
    research: <MagnifyingGlass {...iconProps} />,
    planning: <CalendarBlank {...iconProps} />,
    admin: <Gear {...iconProps} />,
    email: <Envelope {...iconProps} />,
    presentation: <PresentationChart {...iconProps} />,
    creative: <LightbulbFilament {...iconProps} />,
  };

  // Check project type first
  if (projectType) {
    const normalizedType = projectType.toLowerCase();
    for (const [key, icon] of Object.entries(typeMap)) {
      if (normalizedType.includes(key)) {
        return icon;
      }
    }
  }

  // Check category as fallback
  if (category) {
    const normalizedCategory = category.toLowerCase();
    for (const [key, icon] of Object.entries(typeMap)) {
      if (normalizedCategory.includes(key)) {
        return icon;
      }
    }
  }

  // Default icon
  return <FolderOpen {...iconProps} />;
};

interface StoryCardProps {
  story: ProcessedStory;
  editedDuration: number;
  onDurationChange: (storyTitle: string, newDuration: number) => void;
  onUpdateTask?: (
    taskIndex: number,
    updates: Partial<{ title: string; duration: number; isFrog: boolean }>
  ) => void;
  onRemoveTask?: (taskIndex: number) => void;
  onRemoveStory?: () => void;
}

/**
 * Editable task row component
 */
interface EditableTaskProps {
  task: ProcessedTask;
  taskIndex: number;
  storyProjectType?: string;
  onUpdate?: (updates: Partial<{ title: string; duration: number; isFrog: boolean }>) => void;
  onRemove?: () => void;
}

const EditableTask = (props: EditableTaskProps) => {
  const [isEditing, setIsEditing] = createSignal(false);
  const [editTitle, setEditTitle] = createSignal(() => props.task.title);
  const [editDuration, setEditDuration] = createSignal(() => props.task.duration);

  const handleSave = () => {
    props.onUpdate?.({
      title: editTitle(),
      duration: editDuration(),
    });
    setIsEditing(false);
  };

  const handleCancel = () => {
    setEditTitle(props.task.title);
    setEditDuration(props.task.duration);
    setIsEditing(false);
  };

  const toggleFrog = () => {
    props.onUpdate?.({ isFrog: !props.task.isFrog });
  };

  return (
    <li style={{ 'margin-bottom': '4px' }}>
      <Show when={isEditing()}>
        {/* Edit Mode */}
        <div
          style={{
            display: 'flex',
            'align-items': 'center',
            gap: '8px',
            padding: '8px',
            background: tempoDesign.colors.secondary,
            'border-radius': tempoDesign.radius.sm,
          }}
        >
          <Input
            type="text"
            value={editTitle()}
            onInput={(e) => setEditTitle(e.currentTarget.value)}
            style={{ flex: 1, 'min-width': '150px' }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') handleSave();
              if (e.key === 'Escape') handleCancel();
            }}
            autofocus
          />
          <NeoNumberInput
            value={editDuration()}
            onChange={(val) => setEditDuration(val)}
            min={5}
            max={180}
            step={5}
            width="50px"
            suffix="min"
            aria-label="Task duration in minutes"
          />
          <button
            type="button"
            onClick={handleSave}
            style={{
              display: 'flex',
              'align-items': 'center',
              'justify-content': 'center',
              width: '24px',
              height: '24px',
              border: 'none',
              background: tempoDesign.colors.primary,
              color: 'white',
              'border-radius': tempoDesign.radius.sm,
              cursor: 'pointer',
            }}
            title="Save changes"
          >
            <Check size={14} weight="bold" />
          </button>
          <button
            type="button"
            onClick={handleCancel}
            style={{
              display: 'flex',
              'align-items': 'center',
              'justify-content': 'center',
              width: '24px',
              height: '24px',
              border: `1px solid ${tempoDesign.colors.border}`,
              background: 'transparent',
              color: tempoDesign.colors.mutedForeground,
              'border-radius': tempoDesign.radius.sm,
              cursor: 'pointer',
            }}
            title="Cancel"
          >
            <X size={14} />
          </button>
        </div>
      </Show>

      <Show when={!isEditing()}>
        {/* View Mode */}
        <div
          style={{
            display: 'flex',
            'align-items': 'flex-start',
            gap: '4px',
            'padding-right': '4px',
          }}
        >
          <div style={{ flex: 1 }}>
            <div
              style={{
                display: 'flex',
                'align-items': 'center',
                gap: '8px',
                'flex-wrap': 'wrap',
              }}
            >
              <span style={{ 'font-size': tempoDesign.typography.sizes.sm }}>-</span>
              <span
                style={{
                  'font-size': tempoDesign.typography.sizes.sm,
                  ...(props.task.isFrog
                    ? {
                        'font-weight': tempoDesign.typography.weights.medium,
                        color: tempoDesign.colors.primary,
                      }
                    : {}),
                }}
              >
                {props.task.title}
              </span>
              <Show when={props.task.isFrog}>
                <Badge
                  variant="secondary"
                  style={{
                    background: tempoDesign.colors.frogBg,
                    color: tempoDesign.colors.frog,
                    'font-size': tempoDesign.typography.sizes.xs,
                    padding: '0 8px',
                    height: '20px',
                  }}
                >
                  FROG
                </Badge>
              </Show>
              <Badge
                variant="outline"
                style={{
                  'font-size': tempoDesign.typography.sizes.xs,
                  'text-transform': 'capitalize',
                }}
              >
                {props.task.taskCategory}
              </Badge>
              <Show
                when={props.task.projectType && props.task.projectType !== props.storyProjectType}
              >
                <Badge variant="secondary" style={{ 'font-size': tempoDesign.typography.sizes.xs }}>
                  {props.task.projectType}
                </Badge>
              </Show>
              <Show
                when={props.task.isFlexible}
                fallback={
                  <Show when={props.task.duration > 0}>
                    <span
                      style={{
                        'font-size': tempoDesign.typography.sizes.xs,
                        color: tempoDesign.colors.mutedForeground,
                      }}
                    >
                      ({props.task.duration} min)
                    </span>
                  </Show>
                }
              >
                <Badge variant="outline" style={{ 'font-size': tempoDesign.typography.sizes.xs }}>
                  time flexible
                </Badge>
              </Show>
            </div>

            {/* Break suggestions */}
            <Show when={props.task.suggestedBreaks?.length}>
              <div
                style={{
                  'margin-left': '24px',
                  'margin-top': '4px',
                  'font-size': tempoDesign.typography.sizes.xs,
                  color: tempoDesign.colors.mutedForeground,
                  display: 'flex',
                  'flex-direction': 'column',
                  gap: '4px',
                }}
              >
                <For each={props.task.suggestedBreaks}>
                  {(breakInfo) => (
                    <div style={{ display: 'flex', 'align-items': 'center', gap: '8px' }}>
                      <Info style={{ height: '12px', width: '12px', 'flex-shrink': 0 }} />
                      <span style={{ 'font-size': tempoDesign.typography.sizes.xs }}>
                        Break recommended at {breakInfo.after}m: {breakInfo.duration}m duration
                        {breakInfo.reason && ` - ${breakInfo.reason}`}
                      </span>
                    </div>
                  )}
                </For>
              </div>
            </Show>
          </div>

          {/* Right side: Difficulty badge + actions */}
          <div
            style={{
              display: 'flex',
              'align-items': 'center',
              gap: '4px',
              'flex-shrink': 0,
            }}
          >
            <Show when={props.task.difficulty}>
              <DifficultyBadge difficulty={props.task.difficulty!} duration={props.task.duration} />
            </Show>

            {/* Action buttons - subtle, visible on hover via CSS */}
            <div
              class="task-actions"
              style={{
                display: 'flex',
                gap: '2px',
                opacity: 0.5,
                transition: 'opacity 0.15s',
              }}
            >
              <button
                type="button"
                onClick={toggleFrog}
                style={{
                  display: 'flex',
                  'align-items': 'center',
                  'justify-content': 'center',
                  width: '22px',
                  height: '22px',
                  border: 'none',
                  background: props.task.isFrog ? tempoDesign.colors.frogBg : 'transparent',
                  color: props.task.isFrog
                    ? tempoDesign.colors.frog
                    : tempoDesign.colors.mutedForeground,
                  'border-radius': tempoDesign.radius.sm,
                  cursor: 'pointer',
                  'font-size': '12px',
                }}
                title={props.task.isFrog ? 'Remove frog status' : 'Mark as frog (high priority)'}
              >
                F
              </button>
              <button
                type="button"
                onClick={() => setIsEditing(true)}
                style={{
                  display: 'flex',
                  'align-items': 'center',
                  'justify-content': 'center',
                  width: '22px',
                  height: '22px',
                  border: 'none',
                  background: 'transparent',
                  color: tempoDesign.colors.mutedForeground,
                  'border-radius': tempoDesign.radius.sm,
                  cursor: 'pointer',
                }}
                title="Edit task"
              >
                <Pencil size={12} />
              </button>
              <button
                type="button"
                onClick={() => props.onRemove?.()}
                style={{
                  display: 'flex',
                  'align-items': 'center',
                  'justify-content': 'center',
                  width: '22px',
                  height: '22px',
                  border: 'none',
                  background: 'transparent',
                  color: tempoDesign.colors.mutedForeground,
                  'border-radius': tempoDesign.radius.sm,
                  cursor: 'pointer',
                }}
                title="Remove task"
              >
                <Trash size={12} />
              </button>
            </div>
          </div>
        </div>
      </Show>
    </li>
  );
};

export const StoryCard = (props: StoryCardProps) => {
  return (
    <div
      style={{
        'border-radius': tempoDesign.radius.lg,
        border: `1px solid ${tempoDesign.colors.cardBorder}`,
        background: tempoDesign.colors.card,
        color: tempoDesign.colors.cardForeground,
        'box-shadow': tempoDesign.shadows.sm,
        padding: '16px',
      }}
    >
      <div style={{ display: 'flex', 'align-items': 'flex-start', gap: '12px' }}>
        {/* Icon container - uses Phosphor icons instead of emoji */}
        <div
          style={{
            width: '40px',
            height: '40px',
            'flex-shrink': 0,
            'border-radius': tempoDesign.radius.md,
            background: `${tempoDesign.colors.primary}15`,
            display: 'flex',
            'align-items': 'center',
            'justify-content': 'center',
          }}
        >
          {getStoryIcon(props.story.projectType, props.story.category)}
        </div>
        <div style={{ flex: 1 }}>
          <div
            style={{
              display: 'flex',
              'align-items': 'center',
              'justify-content': 'space-between',
              gap: '8px',
            }}
          >
            <div
              style={{ display: 'flex', 'align-items': 'center', gap: '8px', 'flex-wrap': 'wrap' }}
            >
              <h5
                style={{
                  'font-weight': tempoDesign.typography.weights.medium,
                  'line-height': '1',
                  'letter-spacing': '-0.025em',
                  margin: 0,
                }}
              >
                {props.story.title}
              </h5>
              <Badge variant={props.story.type === 'flexible' ? 'outline' : 'default'}>
                {props.story.type}
              </Badge>
              <Show when={props.story.projectType}>
                <Badge variant="secondary" style={{ 'font-size': tempoDesign.typography.sizes.xs }}>
                  {props.story.projectType}
                </Badge>
              </Show>
            </div>
            {/* Remove story button */}
            <Show when={props.onRemoveStory}>
              <button
                type="button"
                onClick={() => props.onRemoveStory?.()}
                style={{
                  display: 'flex',
                  'align-items': 'center',
                  'justify-content': 'center',
                  width: '24px',
                  height: '24px',
                  border: 'none',
                  background: 'transparent',
                  color: tempoDesign.colors.mutedForeground,
                  'border-radius': tempoDesign.radius.sm,
                  cursor: 'pointer',
                  opacity: 0.6,
                  transition: 'opacity 0.15s',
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
            </Show>
          </div>
          <div style={{ 'font-size': tempoDesign.typography.sizes.sm }}>
            <p
              style={{
                'margin-top': '4px',
                color: tempoDesign.colors.mutedForeground,
                'line-height': tempoDesign.typography.lineHeights.relaxed,
                margin: '4px 0 0 0',
              }}
            >
              {props.story.summary}
            </p>
            <ul
              style={{
                'margin-top': '8px',
                display: 'flex',
                'flex-direction': 'column',
                gap: '8px',
                padding: 0,
                'list-style': 'none',
              }}
            >
              <For each={props.story.tasks}>
                {(task, index) => (
                  <EditableTask
                    task={task}
                    taskIndex={index()}
                    storyProjectType={props.story.projectType}
                    onUpdate={(updates) => props.onUpdateTask?.(index(), updates)}
                    onRemove={() => props.onRemoveTask?.(index())}
                  />
                )}
              </For>
            </ul>
            <Show when={props.story.type !== 'milestone'}>
              <div
                style={{
                  'margin-top': '12px',
                  display: 'flex',
                  'align-items': 'center',
                  gap: '8px',
                }}
              >
                <Clock
                  style={{
                    height: '16px',
                    width: '16px',
                    color: tempoDesign.colors.mutedForeground,
                  }}
                />
                <div style={{ display: 'flex', 'align-items': 'center', gap: '8px' }}>
                  <Input
                    type="number"
                    value={props.editedDuration || ''}
                    onInput={(e) => {
                      const value = e.currentTarget.value;
                      const duration = parseInt(value, 10);
                      if (!isNaN(duration) && duration > 0) {
                        props.onDurationChange(props.story.title, duration);
                      }
                    }}
                    style={{
                      width: '80px',
                      height: '28px',
                      'font-size': tempoDesign.typography.sizes.sm,
                    }}
                    min="1"
                  />
                  <span
                    style={{
                      'font-size': tempoDesign.typography.sizes.sm,
                      color: tempoDesign.colors.mutedForeground,
                    }}
                  >
                    min total
                  </span>
                </div>
              </div>
            </Show>
          </div>
        </div>
      </div>

      {/* CSS for hover effects on task actions */}
      <style>{`
        li:hover .task-actions {
          opacity: 1 !important;
        }
      `}</style>
    </div>
  );
};
