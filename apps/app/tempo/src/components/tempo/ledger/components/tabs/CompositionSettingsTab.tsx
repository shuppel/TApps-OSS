/**
 * CompositionSettingsTab
 *
 * Manages composition settings including:
 * - General settings (description, status, dates)
 * - Custom stages/columns management
 * - Collaborators (placeholder for premium feature)
 * - Danger zone (archive/delete)
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import {
  Component,
  Show,
  For,
  createSignal,
  createEffect,
  onMount,
  onCleanup,
  JSX,
} from 'solid-js';
import {
  Trash,
  Plus,
  Archive,
  GearSix,
  Users,
  ListBullets,
  DotsSixVertical,
  Warning,
  Funnel,
  CaretDown,
} from 'phosphor-solid';
import { tempoDesign } from '../../../theme/tempo-design';
import { Grid } from '@shared/ui';
import { Button } from '../../../ui/button';
import { Select } from '../../../ui/select';
import { NeoCheckbox } from '../../../ui/neo-checkbox';
import { LedgerService } from '../../services/ledger.service';
import type {
  TagMetadata,
  TagStatus,
  CompositionStage,
} from '@shared/core';
import { OFFRAMP_PRESETS } from '@shared/core';
import { logger } from '@shared/auth';

const log = logger.create('CompositionSettingsTab');

// =============================================================================
// TYPES
// =============================================================================

export interface CompositionSettingsTabProps {
  projectTag: string;
  metadata: TagMetadata | null;
  onMetadataUpdate: () => void;
  onDelete: () => void;
}

// Preset colors for stages
const STAGE_COLORS = [
  '#6B7280', // Gray
  '#3B82F6', // Blue
  '#10B981', // Green
  '#F59E0B', // Amber
  '#EF4444', // Red
  '#8B5CF6', // Purple
  '#EC4899', // Pink
  '#06B6D4', // Cyan
];

const STATUS_OPTIONS: { value: TagStatus; label: string }[] = [
  { value: 'active', label: 'Active' },
  { value: 'on-hold', label: 'On Hold' },
  { value: 'completed', label: 'Completed' },
  { value: 'archived', label: 'Archived' },
];

// =============================================================================
// CONFIRMATION MODAL
// =============================================================================

interface ConfirmModalProps {
  isOpen: boolean;
  title: string;
  message: string;
  confirmLabel: string;
  confirmVariant?: 'default' | 'destructive';
  onConfirm: () => void;
  onCancel: () => void;
}

const ConfirmModal: Component<ConfirmModalProps> = (props) => {
  const handleKeyDown = (e: globalThis.KeyboardEvent) => {
    if (e.key === 'Escape') {
      props.onCancel();
    }
  };

  onMount(() => {
    document.addEventListener('keydown', handleKeyDown);
  });

  onCleanup(() => {
    document.removeEventListener('keydown', handleKeyDown);
  });

  return (
    <Show when={props.isOpen}>
      <div
        style={{
          position: 'fixed',
          inset: 0,
          background: 'rgba(0, 0, 0, 0.6)',
          'backdrop-filter': 'blur(4px)',
          'z-index': 1000,
          display: 'flex',
          'align-items': 'center',
          'justify-content': 'center',
          padding: tempoDesign.spacing.lg,
        }}
        onClick={(e) => {
          if (e.target === e.currentTarget) props.onCancel();
        }}
      >
        <div
          style={{
            width: '100%',
            'max-width': '400px',
            background: tempoDesign.colors.card,
            border: `1px solid ${tempoDesign.colors.cardBorder}`,
            'border-radius': tempoDesign.radius.xl,
            'box-shadow': tempoDesign.shadows.lg,
            overflow: 'hidden',
          }}
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-modal-title"
        >
          <div
            style={{
              padding: tempoDesign.spacing['2xl'],
              display: 'flex',
              'flex-direction': 'column',
              'align-items': 'center',
              gap: tempoDesign.spacing.lg,
            }}
          >
            <div
              style={{
                width: '64px',
                height: '64px',
                'border-radius': tempoDesign.radius.lg,
                background:
                  props.confirmVariant === 'destructive'
                    ? 'rgba(220, 38, 38, 0.15)'
                    : 'rgba(94, 106, 210, 0.15)',
                border: `1px solid ${
                  props.confirmVariant === 'destructive'
                    ? tempoDesign.colors.destructive
                    : tempoDesign.colors.primary
                }`,
                display: 'flex',
                'align-items': 'center',
                'justify-content': 'center',
              }}
            >
              <Warning
                size={32}
                color={
                  props.confirmVariant === 'destructive'
                    ? tempoDesign.colors.destructive
                    : tempoDesign.colors.primary
                }
                weight="duotone"
              />
            </div>

            <h2
              id="confirm-modal-title"
              style={{
                margin: 0,
                'font-size': tempoDesign.typography.sizes.xl,
                'font-weight': tempoDesign.typography.weights.semibold,
                color: tempoDesign.colors.foreground,
                'text-align': 'center',
              }}
            >
              {props.title}
            </h2>

            <p
              style={{
                margin: 0,
                'font-size': tempoDesign.typography.sizes.sm,
                color: tempoDesign.colors.mutedForeground,
                'line-height': tempoDesign.typography.lineHeights.relaxed,
                'text-align': 'center',
              }}
            >
              {props.message}
            </p>
          </div>

          <div
            style={{
              display: 'flex',
              gap: tempoDesign.spacing.sm,
              padding: tempoDesign.spacing.lg,
              'border-top': `1px solid ${tempoDesign.colors.cardBorder}`,
              'justify-content': 'flex-end',
            }}
          >
            <Button variant="ghost" onClick={props.onCancel}>
              Cancel
            </Button>
            <Button
              variant="default"
              onClick={props.onConfirm}
              style={
                props.confirmVariant === 'destructive'
                  ? { background: tempoDesign.colors.destructive }
                  : undefined
              }
              onMouseEnter={(e) => {
                if (props.confirmVariant === 'destructive') {
                  e.currentTarget.style.background = '#B91C1C';
                }
              }}
              onMouseLeave={(e) => {
                if (props.confirmVariant === 'destructive') {
                  e.currentTarget.style.background = tempoDesign.colors.destructive;
                }
              }}
            >
              {props.confirmLabel}
            </Button>
          </div>
        </div>
      </div>
    </Show>
  );
};

// =============================================================================
// SECTION COMPONENT
// =============================================================================

interface SectionProps {
  title: string;
  icon: typeof GearSix;
  iconColor?: string;
  children: JSX.Element;
}

const Section: Component<SectionProps> = (props) => {
  return (
    <div
      style={{
        padding: tempoDesign.spacing.lg,
        background: tempoDesign.colors.card,
        border: `1px solid ${tempoDesign.colors.cardBorder}`,
        'border-radius': tempoDesign.radius.lg,
      }}
    >
      <div
        style={{
          display: 'flex',
          'align-items': 'center',
          gap: tempoDesign.spacing.sm,
          'margin-bottom': tempoDesign.spacing.lg,
        }}
      >
        <props.icon
          size={18}
          color={props.iconColor || tempoDesign.colors.primary}
          weight="duotone"
        />
        <h3
          style={{
            margin: 0,
            'font-size': tempoDesign.typography.sizes.sm,
            'font-weight': tempoDesign.typography.weights.semibold,
            color: tempoDesign.colors.foreground,
          }}
        >
          {props.title}
        </h3>
      </div>
      {props.children}
    </div>
  );
};

// =============================================================================
// STAGE TYPE CONFIG
// =============================================================================

const STAGE_TYPE_CONFIG: Record<
  'active' | 'terminal',
  { label: string; color: string; description: string }
> = {
  active: {
    label: 'Active',
    color: '#3B82F6',
    description: 'In-progress workflow stage',
  },
  terminal: {
    label: 'Done',
    color: '#10B981',
    description: 'Successful completion stage',
  },
};

// =============================================================================
// STAGE ITEM COMPONENT
// =============================================================================

interface StageItemProps {
  stage: CompositionStage;
  onNameChange: (name: string) => void;
  onColorChange: () => void;
  onStageTypeChange: (stageType: 'active' | 'terminal') => void;
  onDelete: () => void;
}

const StageItem: Component<StageItemProps> = (props) => {
  const [isEditing, setIsEditing] = createSignal(false);
  const [editValue, setEditValue] = createSignal('');
  const [showTypeMenu, setShowTypeMenu] = createSignal(false);
  let inputRef: globalThis.HTMLInputElement | undefined;

  const currentType = () => (props.stage.stageType === 'terminal' ? 'terminal' : 'active');

  const handleStartEdit = () => {
    setEditValue(props.stage.name);
    setIsEditing(true);
  };

  const handleSave = () => {
    const trimmed = editValue().trim();
    if (trimmed && trimmed !== props.stage.name) {
      props.onNameChange(trimmed);
    }
    setIsEditing(false);
  };

  const handleKeyDown = (e: globalThis.KeyboardEvent) => {
    if (e.key === 'Enter') {
      handleSave();
    } else if (e.key === 'Escape') {
      setIsEditing(false);
    }
  };

  createEffect(() => {
    if (isEditing() && inputRef) {
      inputRef.focus();
      inputRef.select();
    }
  });

  return (
    <div
      style={{
        display: 'flex',
        'align-items': 'center',
        gap: tempoDesign.spacing.sm,
        padding: tempoDesign.spacing.sm,
        background: tempoDesign.colors.secondary,
        'border-radius': tempoDesign.radius.md,
      }}
    >
      {/* Drag Handle */}
      <div
        style={{
          display: 'flex',
          'align-items': 'center',
          cursor: 'grab',
          color: tempoDesign.colors.mutedForeground,
        }}
        title="Drag to reorder"
      >
        <DotsSixVertical size={16} />
      </div>

      {/* Color Indicator */}
      <button
        onClick={() => props.onColorChange()}
        style={{
          width: '16px',
          height: '16px',
          'border-radius': tempoDesign.radius.sm,
          background: props.stage.color || STAGE_COLORS[0],
          border: 'none',
          cursor: 'pointer',
          'flex-shrink': 0,
        }}
        title="Click to change color"
        aria-label="Change stage color"
      />

      {/* Name */}
      <Show
        when={isEditing()}
        fallback={
          <button
            onClick={handleStartEdit}
            style={{
              flex: 1,
              background: 'transparent',
              border: 'none',
              padding: `${tempoDesign.spacing.xs} ${tempoDesign.spacing.sm}`,
              'font-size': tempoDesign.typography.sizes.sm,
              color: tempoDesign.colors.foreground,
              'text-align': 'left',
              cursor: 'pointer',
              'border-radius': tempoDesign.radius.sm,
              transition: `background ${tempoDesign.transitions.fast}`,
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.background = tempoDesign.colors.secondaryHover;
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.background = 'transparent';
            }}
            aria-label={`Edit stage name: ${props.stage.name}`}
          >
            {props.stage.name}
          </button>
        }
      >
        <input
          ref={inputRef}
          type="text"
          value={editValue()}
          onInput={(e) => setEditValue(e.currentTarget.value)}
          onBlur={handleSave}
          onKeyDown={handleKeyDown}
          style={{
            flex: 1,
            padding: `${tempoDesign.spacing.xs} ${tempoDesign.spacing.sm}`,
            'font-size': tempoDesign.typography.sizes.sm,
            color: tempoDesign.colors.foreground,
            background: tempoDesign.colors.background,
            border: `1px solid ${tempoDesign.colors.primary}`,
            'border-radius': tempoDesign.radius.sm,
            outline: 'none',
          }}
        />
      </Show>

      {/* Stage Type Badge/Dropdown */}
      <div style={{ position: 'relative' }}>
        <button
          onClick={() => setShowTypeMenu(!showTypeMenu())}
          style={{
            display: 'flex',
            'align-items': 'center',
            gap: '4px',
            padding: `4px 8px`,
            'border-radius': tempoDesign.radius.sm,
            border: 'none',
            background: `${STAGE_TYPE_CONFIG[currentType()].color}20`,
            color: STAGE_TYPE_CONFIG[currentType()].color,
            'font-size': '11px',
            'font-weight': tempoDesign.typography.weights.medium,
            cursor: 'pointer',
            transition: `all ${tempoDesign.transitions.fast}`,
          }}
          title={STAGE_TYPE_CONFIG[currentType()].description}
        >
          {STAGE_TYPE_CONFIG[currentType()].label}
          <CaretDown size={10} />
        </button>

        {/* Type Dropdown Menu */}
        <Show when={showTypeMenu()}>
          <div
            style={{
              position: 'absolute',
              top: '100%',
              right: 0,
              'margin-top': '4px',
              background: tempoDesign.colors.card,
              border: `1px solid ${tempoDesign.colors.cardBorder}`,
              'border-radius': tempoDesign.radius.md,
              'box-shadow': tempoDesign.shadows.lg,
              'z-index': 100,
              'min-width': '140px',
              overflow: 'hidden',
            }}
          >
            <For each={['active', 'terminal'] as const}>
              {(type) => (
                <button
                  onClick={() => {
                    props.onStageTypeChange(type);
                    setShowTypeMenu(false);
                  }}
                  style={{
                    display: 'flex',
                    'align-items': 'center',
                    gap: tempoDesign.spacing.sm,
                    width: '100%',
                    padding: `${tempoDesign.spacing.sm} ${tempoDesign.spacing.md}`,
                    background:
                      currentType() === type ? tempoDesign.colors.secondary : 'transparent',
                    border: 'none',
                    'text-align': 'left',
                    cursor: 'pointer',
                    transition: `background ${tempoDesign.transitions.fast}`,
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.background = tempoDesign.colors.secondary;
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.background =
                      currentType() === type ? tempoDesign.colors.secondary : 'transparent';
                  }}
                >
                  <div
                    style={{
                      width: '8px',
                      height: '8px',
                      'border-radius': '50%',
                      background: STAGE_TYPE_CONFIG[type].color,
                    }}
                  />
                  <div>
                    <div
                      style={{
                        'font-size': tempoDesign.typography.sizes.sm,
                        color: tempoDesign.colors.foreground,
                        'font-weight': tempoDesign.typography.weights.medium,
                      }}
                    >
                      {STAGE_TYPE_CONFIG[type].label}
                    </div>
                    <div
                      style={{
                        'font-size': '10px',
                        color: tempoDesign.colors.mutedForeground,
                      }}
                    >
                      {STAGE_TYPE_CONFIG[type].description}
                    </div>
                  </div>
                </button>
              )}
            </For>
          </div>
        </Show>
      </div>

      {/* Delete Button */}
      <button
        onClick={() => props.onDelete()}
        style={{
          display: 'flex',
          'align-items': 'center',
          'justify-content': 'center',
          width: '28px',
          height: '28px',
          background: 'transparent',
          border: 'none',
          'border-radius': tempoDesign.radius.sm,
          cursor: 'pointer',
          color: tempoDesign.colors.mutedForeground,
          transition: `all ${tempoDesign.transitions.fast}`,
        }}
        onMouseEnter={(e) => {
          e.currentTarget.style.background = 'rgba(220, 38, 38, 0.15)';
          e.currentTarget.style.color = tempoDesign.colors.destructive;
        }}
        onMouseLeave={(e) => {
          e.currentTarget.style.background = 'transparent';
          e.currentTarget.style.color = tempoDesign.colors.mutedForeground;
        }}
        title="Delete stage"
        aria-label={`Delete stage: ${props.stage.name}`}
      >
        <Trash size={16} />
      </button>
    </div>
  );
};

// =============================================================================
// OFFRAMP STAGE ITEM COMPONENT
// =============================================================================

interface OfframpStageItemProps {
  stage: CompositionStage;
  onNameChange: (name: string) => void;
  onColorChange: () => void;
  onDefaultCollapsedChange: (collapsed: boolean) => void;
  onDelete: () => void;
}

const OfframpStageItem: Component<OfframpStageItemProps> = (props) => {
  const [isEditing, setIsEditing] = createSignal(false);
  const [editValue, setEditValue] = createSignal('');
  let inputRef: globalThis.HTMLInputElement | undefined;

  const handleStartEdit = () => {
    setEditValue(props.stage.name);
    setIsEditing(true);
  };

  const handleSave = () => {
    const trimmed = editValue().trim();
    if (trimmed && trimmed !== props.stage.name) {
      props.onNameChange(trimmed);
    }
    setIsEditing(false);
  };

  const handleKeyDown = (e: globalThis.KeyboardEvent) => {
    if (e.key === 'Enter') {
      handleSave();
    } else if (e.key === 'Escape') {
      setIsEditing(false);
    }
  };

  createEffect(() => {
    if (isEditing() && inputRef) {
      inputRef.focus();
      inputRef.select();
    }
  });

  return (
    <div
      style={{
        display: 'flex',
        'flex-direction': 'column',
        gap: tempoDesign.spacing.sm,
        padding: tempoDesign.spacing.sm,
        background: tempoDesign.colors.secondary,
        'border-radius': tempoDesign.radius.md,
        border: `1px solid ${tempoDesign.colors.border}`,
      }}
    >
      <div
        style={{
          display: 'flex',
          'align-items': 'center',
          gap: tempoDesign.spacing.sm,
        }}
      >
        {/* Drag Handle */}
        <div
          style={{
            display: 'flex',
            'align-items': 'center',
            cursor: 'grab',
            color: tempoDesign.colors.mutedForeground,
          }}
          title="Drag to reorder"
        >
          <DotsSixVertical size={16} />
        </div>

        {/* Color Indicator */}
        <button
          onClick={() => props.onColorChange()}
          style={{
            width: '16px',
            height: '16px',
            'border-radius': tempoDesign.radius.sm,
            background: props.stage.color || '#6B7280',
            border: 'none',
            cursor: 'pointer',
            'flex-shrink': 0,
          }}
          title="Click to change color"
          aria-label="Change offramp color"
        />

        {/* Name */}
        <Show
          when={isEditing()}
          fallback={
            <button
              onClick={handleStartEdit}
              style={{
                flex: 1,
                background: 'transparent',
                border: 'none',
                padding: `${tempoDesign.spacing.xs} ${tempoDesign.spacing.sm}`,
                'font-size': tempoDesign.typography.sizes.sm,
                color: tempoDesign.colors.foreground,
                'text-align': 'left',
                cursor: 'pointer',
                'border-radius': tempoDesign.radius.sm,
                transition: `background ${tempoDesign.transitions.fast}`,
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.background = tempoDesign.colors.secondaryHover;
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.background = 'transparent';
              }}
              aria-label={`Edit offramp name: ${props.stage.name}`}
            >
              {props.stage.name}
            </button>
          }
        >
          <input
            ref={inputRef}
            type="text"
            value={editValue()}
            onInput={(e) => setEditValue(e.currentTarget.value)}
            onBlur={handleSave}
            onKeyDown={handleKeyDown}
            style={{
              flex: 1,
              padding: `${tempoDesign.spacing.xs} ${tempoDesign.spacing.sm}`,
              'font-size': tempoDesign.typography.sizes.sm,
              color: tempoDesign.colors.foreground,
              background: tempoDesign.colors.background,
              border: `1px solid ${tempoDesign.colors.primary}`,
              'border-radius': tempoDesign.radius.sm,
              outline: 'none',
            }}
          />
        </Show>

        {/* Delete Button */}
        <button
          onClick={() => props.onDelete()}
          style={{
            display: 'flex',
            'align-items': 'center',
            'justify-content': 'center',
            width: '28px',
            height: '28px',
            background: 'transparent',
            border: 'none',
            'border-radius': tempoDesign.radius.sm,
            cursor: 'pointer',
            color: tempoDesign.colors.mutedForeground,
            transition: `all ${tempoDesign.transitions.fast}`,
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.background = 'rgba(220, 38, 38, 0.15)';
            e.currentTarget.style.color = tempoDesign.colors.destructive;
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.background = 'transparent';
            e.currentTarget.style.color = tempoDesign.colors.mutedForeground;
          }}
          title="Delete offramp"
          aria-label={`Delete offramp: ${props.stage.name}`}
        >
          <Trash size={16} />
        </button>
      </div>

      {/* Default Collapsed Toggle */}
      <div
        style={{
          display: 'flex',
          'align-items': 'center',
          gap: tempoDesign.spacing.sm,
          'padding-left': '28px', // Align with name after drag handle
        }}
      >
        <NeoCheckbox
          checked={props.stage.defaultCollapsed ?? true}
          onChange={props.onDefaultCollapsedChange}
          size="sm"
        />
        <span
          style={{
            'font-size': tempoDesign.typography.sizes.xs,
            color: tempoDesign.colors.mutedForeground,
          }}
        >
          Collapse by default
        </span>
      </div>
    </div>
  );
};

// Offramp color options (grey and red variants)
const OFFRAMP_COLORS = [
  '#6B7280', // Gray
  '#EF4444', // Red
  '#4B5563', // Darker gray
  '#DC2626', // Darker red
  '#9CA3AF', // Lighter gray
  '#F87171', // Lighter red
];

// =============================================================================
// MAIN COMPONENT
// =============================================================================

export const CompositionSettingsTab: Component<CompositionSettingsTabProps> = (props) => {
  // Local state
  const [description, setDescription] = createSignal('');
  const [status, setStatus] = createSignal<TagStatus>('active');
  const [startDate, setStartDate] = createSignal('');
  const [endDate, setEndDate] = createSignal('');
  const [stages, setStages] = createSignal<CompositionStage[]>([]);
  const [isSaving, setIsSaving] = createSignal(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = createSignal(false);
  const [showDeleteStageConfirm, setShowDeleteStageConfirm] = createSignal<string | null>(null);
  const [showOfframpPresets, setShowOfframpPresets] = createSignal(false);

  // Computed: Filter stages by type
  const activeStages = () => stages().filter((s) => (s.stageType ?? 'active') !== 'offramp');
  const offrampStages = () => stages().filter((s) => s.stageType === 'offramp');

  // Sync state with props.metadata
  createEffect(() => {
    const meta = props.metadata;
    if (meta) {
      setDescription(meta.description || '');
      setStatus(meta.status || 'active');
      setStartDate(meta.startDate || '');
      setEndDate(meta.endDate || '');
      setStages(meta.stages || []);
    }
  });

  // ==========================================================================
  // HANDLERS
  // ==========================================================================

  const handleDescriptionBlur = async () => {
    if (!props.metadata) return;

    const newDescription = description().trim();
    if (newDescription === (props.metadata.description || '')) return;

    setIsSaving(true);
    try {
      await LedgerService.updateTagMetadata(props.projectTag, {
        description: newDescription || undefined,
      });
      props.onMetadataUpdate();
      log.info('Updated project description');
    } catch (error) {
      log.error('Failed to update description', error);
    } finally {
      setIsSaving(false);
    }
  };

  const handleStatusChange = async (newStatus: TagStatus) => {
    if (!props.metadata || newStatus === status()) return;

    setStatus(newStatus);
    setIsSaving(true);
    try {
      await LedgerService.updateTagMetadata(props.projectTag, { status: newStatus });
      props.onMetadataUpdate();
      log.info('Updated project status', { status: newStatus });
    } catch (error) {
      log.error('Failed to update status', error);
      setStatus(props.metadata.status || 'active');
    } finally {
      setIsSaving(false);
    }
  };

  const handleStartDateChange = async (newDate: string) => {
    if (!props.metadata) return;

    setStartDate(newDate);
    setIsSaving(true);
    try {
      await LedgerService.updateTagMetadata(props.projectTag, {
        startDate: newDate || undefined,
      });
      props.onMetadataUpdate();
      log.info('Updated project start date');
    } catch (error) {
      log.error('Failed to update start date', error);
    } finally {
      setIsSaving(false);
    }
  };

  const handleEndDateChange = async (newDate: string) => {
    if (!props.metadata) return;

    setEndDate(newDate);
    setIsSaving(true);
    try {
      await LedgerService.updateTagMetadata(props.projectTag, {
        endDate: newDate || undefined,
      });
      props.onMetadataUpdate();
      log.info('Updated project end date');
    } catch (error) {
      log.error('Failed to update end date', error);
    } finally {
      setIsSaving(false);
    }
  };

  // ==========================================================================
  // STAGE HANDLERS
  // ==========================================================================

  const handleAddStage = async () => {
    setIsSaving(true);
    try {
      const currentStages = stages();
      const activeCount = activeStages().length;
      const colorIndex = activeCount % STAGE_COLORS.length;
      const newStage = await LedgerService.addCompositionStage(props.projectTag, {
        name: `Stage ${activeCount + 1}`,
        color: STAGE_COLORS[colorIndex],
        order: currentStages.length,
        stageType: 'active',
      });
      setStages([...currentStages, newStage]);
      props.onMetadataUpdate();
      log.info('Added new stage');
    } catch (error) {
      log.error('Failed to add stage', error);
    } finally {
      setIsSaving(false);
    }
  };

  const handleStageNameChange = async (stageId: string, newName: string) => {
    setIsSaving(true);
    try {
      await LedgerService.updateCompositionStage(props.projectTag, stageId, { name: newName });
      setStages((prev) => prev.map((s) => (s.id === stageId ? { ...s, name: newName } : s)));
      props.onMetadataUpdate();
      log.info('Updated stage name', { stageId, newName });
    } catch (error) {
      log.error('Failed to update stage name', error);
    } finally {
      setIsSaving(false);
    }
  };

  const handleStageColorChange = async (stageId: string) => {
    const stage = stages().find((s) => s.id === stageId);
    if (!stage) return;

    const currentIndex = STAGE_COLORS.indexOf(stage.color || STAGE_COLORS[0]);
    const nextIndex = (currentIndex + 1) % STAGE_COLORS.length;
    const newColor = STAGE_COLORS[nextIndex];

    setIsSaving(true);
    try {
      await LedgerService.updateCompositionStage(props.projectTag, stageId, { color: newColor });
      setStages((prev) => prev.map((s) => (s.id === stageId ? { ...s, color: newColor } : s)));
      props.onMetadataUpdate();
      log.info('Updated stage color', { stageId, newColor });
    } catch (error) {
      log.error('Failed to update stage color', error);
    } finally {
      setIsSaving(false);
    }
  };

  const handleStageTypeChange = async (stageId: string, stageType: 'active' | 'terminal') => {
    setIsSaving(true);
    try {
      await LedgerService.updateCompositionStage(props.projectTag, stageId, { stageType });
      setStages((prev) => prev.map((s) => (s.id === stageId ? { ...s, stageType } : s)));
      props.onMetadataUpdate();
      log.info('Updated stage type', { stageId, stageType });
    } catch (error) {
      log.error('Failed to update stage type', error);
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteStage = async (stageId: string) => {
    setShowDeleteStageConfirm(null);
    setIsSaving(true);
    try {
      await LedgerService.deleteCompositionStage(props.projectTag, stageId);
      setStages((prev) => prev.filter((s) => s.id !== stageId));
      props.onMetadataUpdate();
      log.info('Deleted stage', { stageId });
    } catch (error) {
      log.error('Failed to delete stage', error);
    } finally {
      setIsSaving(false);
    }
  };

  // ==========================================================================
  // DANGER ZONE HANDLERS
  // ==========================================================================

  const handleArchiveToggle = async () => {
    if (!props.metadata) return;

    const newArchived = !props.metadata.isArchived;
    setIsSaving(true);
    try {
      await LedgerService.updateTagMetadata(props.projectTag, { isArchived: newArchived });
      props.onMetadataUpdate();
      log.info('Toggled project archive', { archived: newArchived });
    } catch (error) {
      log.error('Failed to toggle archive', error);
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteProject = async () => {
    setShowDeleteConfirm(false);
    setIsSaving(true);
    try {
      await LedgerService.deleteTagMetadata(props.projectTag);
      log.info('Deleted project');
      props.onDelete();
    } catch (error) {
      log.error('Failed to delete project', error);
    } finally {
      setIsSaving(false);
    }
  };

  // ==========================================================================
  // OFFRAMP HANDLERS
  // ==========================================================================

  const handleAddOfframp = async (presetName?: string) => {
    setShowOfframpPresets(false);
    setIsSaving(true);
    try {
      const currentStages = stages();
      const offrampCount = offrampStages().length;

      // Find preset if specified, otherwise create a generic offramp
      const preset = presetName ? OFFRAMP_PRESETS.find((p) => p.name === presetName) : undefined;
      const name = preset?.name || `Offramp ${offrampCount + 1}`;
      const color = preset?.color || OFFRAMP_COLORS[offrampCount % OFFRAMP_COLORS.length];

      const newStage = await LedgerService.addCompositionStage(props.projectTag, {
        name,
        color,
        order: currentStages.length,
        stageType: 'offramp',
        defaultCollapsed: true,
      });
      setStages([...currentStages, newStage]);
      props.onMetadataUpdate();
      log.info('Added new offramp', { name });
    } catch (error) {
      log.error('Failed to add offramp', error);
    } finally {
      setIsSaving(false);
    }
  };

  const handleOfframpNameChange = async (stageId: string, newName: string) => {
    setIsSaving(true);
    try {
      await LedgerService.updateCompositionStage(props.projectTag, stageId, { name: newName });
      setStages((prev) => prev.map((s) => (s.id === stageId ? { ...s, name: newName } : s)));
      props.onMetadataUpdate();
      log.info('Updated offramp name', { stageId, newName });
    } catch (error) {
      log.error('Failed to update offramp name', error);
    } finally {
      setIsSaving(false);
    }
  };

  const handleOfframpColorChange = async (stageId: string) => {
    const stage = stages().find((s) => s.id === stageId);
    if (!stage) return;

    const currentIndex = OFFRAMP_COLORS.indexOf(stage.color || OFFRAMP_COLORS[0]);
    const nextIndex = (currentIndex + 1) % OFFRAMP_COLORS.length;
    const newColor = OFFRAMP_COLORS[nextIndex];

    setIsSaving(true);
    try {
      await LedgerService.updateCompositionStage(props.projectTag, stageId, { color: newColor });
      setStages((prev) => prev.map((s) => (s.id === stageId ? { ...s, color: newColor } : s)));
      props.onMetadataUpdate();
      log.info('Updated offramp color', { stageId, newColor });
    } catch (error) {
      log.error('Failed to update offramp color', error);
    } finally {
      setIsSaving(false);
    }
  };

  const handleOfframpCollapsedChange = async (stageId: string, collapsed: boolean) => {
    setIsSaving(true);
    try {
      await LedgerService.updateCompositionStage(props.projectTag, stageId, {
        defaultCollapsed: collapsed,
      });
      setStages((prev) =>
        prev.map((s) => (s.id === stageId ? { ...s, defaultCollapsed: collapsed } : s))
      );
      props.onMetadataUpdate();
      log.info('Updated offramp defaultCollapsed', { stageId, collapsed });
    } catch (error) {
      log.error('Failed to update offramp defaultCollapsed', error);
    } finally {
      setIsSaving(false);
    }
  };

  // Get available presets (ones not already added)
  const availablePresets = () => {
    const existingNames = new Set(offrampStages().map((s) => s.name.toLowerCase()));
    return OFFRAMP_PRESETS.filter((p) => !existingNames.has(p.name.toLowerCase()));
  };

  // ==========================================================================
  // RENDER
  // ==========================================================================

  return (
    <div
      style={{
        display: 'flex',
        'flex-direction': 'column',
        gap: tempoDesign.spacing.lg,
        'max-width': '600px',
      }}
    >
      {/* General Settings */}
      <Section title="General Settings" icon={GearSix}>
        <div
          style={{
            display: 'flex',
            'flex-direction': 'column',
            gap: tempoDesign.spacing.lg,
          }}
        >
          {/* Description */}
          <div>
            <label
              style={{
                display: 'block',
                'font-size': tempoDesign.typography.sizes.xs,
                'font-weight': tempoDesign.typography.weights.medium,
                color: tempoDesign.colors.mutedForeground,
                'margin-bottom': tempoDesign.spacing.sm,
                'text-transform': 'uppercase',
                'letter-spacing': '0.05em',
              }}
            >
              Description
            </label>
            <textarea
              value={description()}
              onInput={(e) => setDescription(e.currentTarget.value)}
              placeholder="Add a description for this project..."
              rows={3}
              style={{
                width: '100%',
                padding: tempoDesign.spacing.md,
                background: tempoDesign.colors.background,
                border: `1px solid ${tempoDesign.colors.border}`,
                'border-radius': tempoDesign.radius.md,
                color: tempoDesign.colors.foreground,
                'font-size': tempoDesign.typography.sizes.sm,
                'font-family': tempoDesign.typography.fontFamily,
                'line-height': tempoDesign.typography.lineHeights.relaxed,
                resize: 'vertical',
                outline: 'none',
              }}
              onFocus={(e) => {
                e.currentTarget.style.borderColor = tempoDesign.colors.primary;
              }}
              onBlur={(e) => {
                e.currentTarget.style.borderColor = tempoDesign.colors.border;
                void handleDescriptionBlur();
              }}
            />
          </div>

          {/* Status */}
          <div>
            <label
              style={{
                display: 'block',
                'font-size': tempoDesign.typography.sizes.xs,
                'font-weight': tempoDesign.typography.weights.medium,
                color: tempoDesign.colors.mutedForeground,
                'margin-bottom': tempoDesign.spacing.sm,
                'text-transform': 'uppercase',
                'letter-spacing': '0.05em',
              }}
            >
              Status
            </label>
            <Select
              value={status()}
              onChange={(value) => void handleStatusChange(value as TagStatus)}
              options={STATUS_OPTIONS}
              aria-label="Project status"
            />
          </div>

          {/* Date Range */}
          <Grid columns={2} gap="md">
            <div>
              <label
                style={{
                  display: 'block',
                  'font-size': tempoDesign.typography.sizes.xs,
                  'font-weight': tempoDesign.typography.weights.medium,
                  color: tempoDesign.colors.mutedForeground,
                  'margin-bottom': tempoDesign.spacing.sm,
                  'text-transform': 'uppercase',
                  'letter-spacing': '0.05em',
                }}
              >
                Start Date
              </label>
              <input
                type="date"
                value={startDate()}
                onChange={(e) => void handleStartDateChange(e.currentTarget.value)}
                style={{
                  width: '100%',
                  padding: tempoDesign.spacing.md,
                  background: tempoDesign.colors.background,
                  border: `1px solid ${tempoDesign.colors.border}`,
                  'border-radius': tempoDesign.radius.md,
                  color: tempoDesign.colors.foreground,
                  'font-size': tempoDesign.typography.sizes.sm,
                  'font-family': tempoDesign.typography.fontFamily,
                  outline: 'none',
                }}
              />
            </div>
            <div>
              <label
                style={{
                  display: 'block',
                  'font-size': tempoDesign.typography.sizes.xs,
                  'font-weight': tempoDesign.typography.weights.medium,
                  color: tempoDesign.colors.mutedForeground,
                  'margin-bottom': tempoDesign.spacing.sm,
                  'text-transform': 'uppercase',
                  'letter-spacing': '0.05em',
                }}
              >
                End Date
              </label>
              <input
                type="date"
                value={endDate()}
                onChange={(e) => void handleEndDateChange(e.currentTarget.value)}
                style={{
                  width: '100%',
                  padding: tempoDesign.spacing.md,
                  background: tempoDesign.colors.background,
                  border: `1px solid ${tempoDesign.colors.border}`,
                  'border-radius': tempoDesign.radius.md,
                  color: tempoDesign.colors.foreground,
                  'font-size': tempoDesign.typography.sizes.sm,
                  'font-family': tempoDesign.typography.fontFamily,
                  outline: 'none',
                }}
              />
            </div>
          </Grid>
        </div>
      </Section>

      {/* Stages Management */}
      <Section title="Stages" icon={ListBullets}>
        <div
          style={{
            display: 'flex',
            'flex-direction': 'column',
            gap: tempoDesign.spacing.sm,
          }}
        >
          <p
            style={{
              margin: 0,
              'font-size': tempoDesign.typography.sizes.xs,
              color: tempoDesign.colors.mutedForeground,
              'margin-bottom': tempoDesign.spacing.sm,
            }}
          >
            Define workflow stages for your pipeline (To Do, In Progress, Done, etc.)
          </p>
          <Show
            when={activeStages().length > 0}
            fallback={
              <p
                style={{
                  margin: 0,
                  padding: tempoDesign.spacing.lg,
                  'text-align': 'center',
                  'font-size': tempoDesign.typography.sizes.sm,
                  color: tempoDesign.colors.mutedForeground,
                }}
              >
                No stages defined. Add stages to organize entries on the board.
              </p>
            }
          >
            <For each={activeStages()}>
              {(stage) => (
                <StageItem
                  stage={stage}
                  onNameChange={(name) => void handleStageNameChange(stage.id, name)}
                  onColorChange={() => void handleStageColorChange(stage.id)}
                  onStageTypeChange={(stageType) => void handleStageTypeChange(stage.id, stageType)}
                  onDelete={() => setShowDeleteStageConfirm(stage.id)}
                />
              )}
            </For>
          </Show>

          <Button
            variant="outline"
            size="sm"
            onClick={() => void handleAddStage()}
            disabled={isSaving()}
            style={{ 'align-self': 'flex-start', 'margin-top': tempoDesign.spacing.sm }}
          >
            <Plus size={16} />
            Add Stage
          </Button>
        </div>
      </Section>

      {/* Offramp Lanes */}
      <Section title="Offramp Lanes" icon={Funnel}>
        <div
          style={{
            display: 'flex',
            'flex-direction': 'column',
            gap: tempoDesign.spacing.sm,
          }}
        >
          <p
            style={{
              margin: 0,
              'font-size': tempoDesign.typography.sizes.xs,
              color: tempoDesign.colors.mutedForeground,
              'margin-bottom': tempoDesign.spacing.sm,
            }}
          >
            Offramps are hidden lanes for items you want to exclude from the active pipeline
            (Rejected, Canceled, Not Applicable, etc.)
          </p>

          <Show when={offrampStages().length > 0}>
            <For each={offrampStages()}>
              {(stage) => (
                <OfframpStageItem
                  stage={stage}
                  onNameChange={(name) => void handleOfframpNameChange(stage.id, name)}
                  onColorChange={() => void handleOfframpColorChange(stage.id)}
                  onDefaultCollapsedChange={(collapsed) =>
                    void handleOfframpCollapsedChange(stage.id, collapsed)
                  }
                  onDelete={() => setShowDeleteStageConfirm(stage.id)}
                />
              )}
            </For>
          </Show>

          {/* Add Offramp with Presets Dropdown */}
          <div
            style={{
              display: 'flex',
              gap: tempoDesign.spacing.sm,
              'align-items': 'flex-start',
              'margin-top': tempoDesign.spacing.sm,
              position: 'relative',
            }}
          >
            <Button
              variant="outline"
              size="sm"
              onClick={() => void handleAddOfframp()}
              disabled={isSaving()}
            >
              <Plus size={16} />
              Add Offramp
            </Button>

            <Show when={availablePresets().length > 0}>
              <div style={{ position: 'relative' }}>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setShowOfframpPresets(!showOfframpPresets())}
                  disabled={isSaving()}
                  style={{
                    color: tempoDesign.colors.mutedForeground,
                  }}
                >
                  <span style={{ 'font-size': tempoDesign.typography.sizes.xs }}>From preset</span>
                  <CaretDown size={14} />
                </Button>

                {/* Presets Dropdown */}
                <Show when={showOfframpPresets()}>
                  <div
                    style={{
                      position: 'absolute',
                      top: '100%',
                      left: 0,
                      'margin-top': '4px',
                      background: tempoDesign.colors.card,
                      border: `1px solid ${tempoDesign.colors.cardBorder}`,
                      'border-radius': tempoDesign.radius.md,
                      'box-shadow': tempoDesign.shadows.lg,
                      'min-width': '180px',
                      'z-index': 100,
                      overflow: 'hidden',
                    }}
                  >
                    <For each={availablePresets()}>
                      {(preset) => (
                        <button
                          onClick={() => void handleAddOfframp(preset.name)}
                          style={{
                            display: 'flex',
                            'align-items': 'center',
                            gap: tempoDesign.spacing.sm,
                            width: '100%',
                            padding: `${tempoDesign.spacing.sm} ${tempoDesign.spacing.md}`,
                            background: 'transparent',
                            border: 'none',
                            'text-align': 'left',
                            cursor: 'pointer',
                            'font-size': tempoDesign.typography.sizes.sm,
                            color: tempoDesign.colors.foreground,
                            transition: `background ${tempoDesign.transitions.fast}`,
                          }}
                          onMouseEnter={(e) => {
                            e.currentTarget.style.background = tempoDesign.colors.secondary;
                          }}
                          onMouseLeave={(e) => {
                            e.currentTarget.style.background = 'transparent';
                          }}
                        >
                          <div
                            style={{
                              width: '12px',
                              height: '12px',
                              'border-radius': '3px',
                              background: preset.color,
                              'flex-shrink': 0,
                            }}
                          />
                          {preset.name}
                        </button>
                      )}
                    </For>
                  </div>
                </Show>
              </div>
            </Show>
          </div>
        </div>
      </Section>

      {/* Collaborators (Placeholder) */}
      <Section title="Collaborators" icon={Users} iconColor={tempoDesign.colors.mutedForeground}>
        <div
          style={{
            padding: tempoDesign.spacing.lg,
            background: tempoDesign.colors.secondary,
            'border-radius': tempoDesign.radius.md,
            'text-align': 'center',
          }}
        >
          <Users
            size={32}
            color={tempoDesign.colors.mutedForeground}
            weight="duotone"
            style={{ 'margin-bottom': tempoDesign.spacing.sm }}
          />
          <p
            style={{
              margin: 0,
              'font-size': tempoDesign.typography.sizes.sm,
              color: tempoDesign.colors.mutedForeground,
              'margin-bottom': tempoDesign.spacing.md,
            }}
          >
            Coming soon
          </p>
          <p
            style={{
              margin: 0,
              'font-size': tempoDesign.typography.sizes.xs,
              color: tempoDesign.colors.mutedForeground,
            }}
          >
            Share projects with team members and collaborate in real-time.
          </p>
          <Button
            variant="secondary"
            size="sm"
            disabled={true}
            style={{ 'margin-top': tempoDesign.spacing.md, opacity: 0.5 }}
            title="Premium feature - Coming soon"
          >
            <Plus size={16} />
            Add Collaborator
          </Button>
        </div>
      </Section>

      {/* Danger Zone */}
      <Section title="Danger Zone" icon={Warning} iconColor={tempoDesign.colors.destructive}>
        <div
          style={{
            display: 'flex',
            'flex-direction': 'column',
            gap: tempoDesign.spacing.md,
          }}
        >
          {/* Archive Toggle */}
          <div
            style={{
              display: 'flex',
              'align-items': 'center',
              'justify-content': 'space-between',
              padding: tempoDesign.spacing.md,
              background: tempoDesign.colors.secondary,
              'border-radius': tempoDesign.radius.md,
            }}
          >
            <div>
              <p
                style={{
                  margin: 0,
                  'font-size': tempoDesign.typography.sizes.sm,
                  'font-weight': tempoDesign.typography.weights.medium,
                  color: tempoDesign.colors.foreground,
                }}
              >
                Archive Project
              </p>
              <p
                style={{
                  margin: 0,
                  'font-size': tempoDesign.typography.sizes.xs,
                  color: tempoDesign.colors.mutedForeground,
                  'margin-top': '2px',
                }}
              >
                Hide from default views. Data will be preserved.
              </p>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => void handleArchiveToggle()}
              disabled={isSaving()}
            >
              <Archive size={16} />
              {props.metadata?.isArchived ? 'Unarchive' : 'Archive'}
            </Button>
          </div>

          {/* Delete Project */}
          <div
            style={{
              display: 'flex',
              'align-items': 'center',
              'justify-content': 'space-between',
              padding: tempoDesign.spacing.md,
              background: 'rgba(220, 38, 38, 0.1)',
              border: `1px solid ${tempoDesign.colors.destructive}`,
              'border-radius': tempoDesign.radius.md,
            }}
          >
            <div>
              <p
                style={{
                  margin: 0,
                  'font-size': tempoDesign.typography.sizes.sm,
                  'font-weight': tempoDesign.typography.weights.medium,
                  color: tempoDesign.colors.foreground,
                }}
              >
                Delete Project
              </p>
              <p
                style={{
                  margin: 0,
                  'font-size': tempoDesign.typography.sizes.xs,
                  color: tempoDesign.colors.mutedForeground,
                  'margin-top': '2px',
                }}
              >
                Permanently remove this project. Entries will keep their tags.
              </p>
            </div>
            <Button
              variant="default"
              size="sm"
              onClick={() => setShowDeleteConfirm(true)}
              disabled={isSaving()}
              style={{ background: tempoDesign.colors.destructive }}
              onMouseEnter={(e) => {
                e.currentTarget.style.background = '#B91C1C';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.background = tempoDesign.colors.destructive;
              }}
            >
              <Trash size={16} />
              Delete
            </Button>
          </div>
        </div>
      </Section>

      {/* Delete Project Confirmation Modal */}
      <ConfirmModal
        isOpen={showDeleteConfirm()}
        title="Delete Project?"
        message={`Are you sure you want to delete the project "#${props.projectTag}"? This will remove the project configuration and stages. Entries with this tag will keep their tags but lose their board positions.`}
        confirmLabel="Delete Project"
        confirmVariant="destructive"
        onConfirm={handleDeleteProject}
        onCancel={() => setShowDeleteConfirm(false)}
      />

      {/* Delete Stage Confirmation Modal */}
      <ConfirmModal
        isOpen={showDeleteStageConfirm() !== null}
        title="Delete Stage?"
        message="Are you sure you want to delete this stage? Entries in this stage will be moved to the first available stage."
        confirmLabel="Delete Stage"
        confirmVariant="destructive"
        onConfirm={() => {
          const stageId = showDeleteStageConfirm();
          if (stageId) {
            void handleDeleteStage(stageId);
          }
        }}
        onCancel={() => setShowDeleteStageConfirm(null)}
      />
    </div>
  );
};
