/**
 * Tag Enrichment Modal
 *
 * Modal for enriching tags with metadata (color, type, dates, etc.)
 * When a tag is enriched with type 'project' or 'collection',
 * it becomes browsable in the Ledger navigation.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Component, Show, createSignal, createEffect, For, onCleanup } from 'solid-js';
import {
  X,
  Tag,
  Stack,
  Folder,
  Archive,
  Trash,
  FloppyDisk,
  Plus,
  ListBullets,
  CaretUp,
  CaretDown,
  CalendarBlank,
  Funnel,
  CheckCircle,
  Circle,
} from 'phosphor-solid';
import { ColorPicker, DEFAULT_PRESET_COLORS } from '../../ui/color-picker';
import { tempoDesign } from '../../theme/tempo-design';
import { Grid } from '@shared/ui';
import { Button } from '../../ui/button';
import { LedgerService } from '../services/ledger.service';
import {
  type TagMetadata,
  type TagType,
  type TagStatus,
  type CompositionStage,
  type StageType,
  TAG_TYPE_COLORS,
  TAG_STATUS_CONFIG,
  DEFAULT_COMPOSITION_STAGES,
  OFFRAMP_PRESETS,
} from '@shared/core';
import { logger } from '@shared/auth';

const log = logger.create('TagEnrichmentModal');

export interface TagEnrichmentModalProps {
  isOpen: boolean;
  tagName: string;
  onClose: () => void;
  onSaved: () => void;
}

const TAG_TYPES: { type: TagType; label: string; icon: typeof Tag; description: string }[] = [
  { type: 'tag', label: 'Tag', icon: Tag, description: 'Simple tag for filtering' },
  {
    type: 'composition',
    label: 'Composition',
    icon: Stack,
    description: 'Initiative with timeline & status',
  },
  {
    type: 'collection',
    label: 'Collection',
    icon: Folder,
    description: 'Group of related entries',
  },
];

const STATUS_OPTIONS: { value: TagStatus; label: string }[] = [
  { value: 'active', label: 'Active' },
  { value: 'on-hold', label: 'On Hold' },
  { value: 'completed', label: 'Completed' },
  { value: 'archived', label: 'Archived' },
];

// Stage type configuration for the dropdown
const STAGE_TYPE_OPTIONS: {
  value: StageType;
  label: string;
  color: string;
  icon: typeof Circle;
}[] = [
  { value: 'active', label: 'Active', color: '#3B82F6', icon: Circle },
  { value: 'terminal', label: 'Done', color: '#10B981', icon: CheckCircle },
  { value: 'offramp', label: 'Offramp', color: '#6B7280', icon: Funnel },
];

export const TagEnrichmentModal: Component<TagEnrichmentModalProps> = (props) => {
  // Form state
  const [tagType, setTagType] = createSignal<TagType>('tag');
  const [color, setColor] = createSignal<string>('#6B7280');
  const [description, setDescription] = createSignal('');
  const [goal, setGoal] = createSignal('');
  const [startDate, setStartDate] = createSignal('');
  const [endDate, setEndDate] = createSignal('');
  const [status, setStatus] = createSignal<TagStatus>('active');
  const [isArchived, setIsArchived] = createSignal(false);

  // Stages state (for compositions)
  const [stages, setStages] = createSignal<CompositionStage[]>([]);
  const [editingStageIndex, setEditingStageIndex] = createSignal(-1);
  const [editingStageName, setEditingStageName] = createSignal('');

  // UI state
  const [isLoading, setIsLoading] = createSignal(true);
  const [isSaving, setIsSaving] = createSignal(false);
  const [entryCount, setEntryCount] = createSignal(0);
  const [existingMetadata, setExistingMetadata] = createSignal<TagMetadata | null>(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = createSignal(false);

  // Load existing metadata when modal opens
  createEffect(() => {
    if (!props.isOpen || !props.tagName) return;

    (async () => {
      setIsLoading(true);
      try {
        const [metadata, entries] = await Promise.all([
          LedgerService.getTagMetadata(props.tagName),
          LedgerService.getEntriesByTag(props.tagName),
        ]);

        setEntryCount(entries.length);
        setExistingMetadata(metadata);

        if (metadata) {
          setTagType(metadata.type);
          setColor(metadata.color || TAG_TYPE_COLORS[metadata.type]);
          setDescription(metadata.description || '');
          setGoal(metadata.goal || '');
          setStartDate(metadata.startDate || '');
          setEndDate(metadata.endDate || '');
          setStatus(metadata.status || 'active');
          setIsArchived(metadata.isArchived);
          if (metadata.stages) {
            setStages([...metadata.stages]);
          } else {
            setStages([]);
          }
        } else {
          // Reset to defaults
          setTagType('tag');
          setColor('#6B7280');
          setDescription('');
          setGoal('');
          setStartDate('');
          setEndDate('');
          setStatus('active');
          setIsArchived(false);
          setStages([]);
        }
      } catch (error) {
        log.error('Failed to load tag metadata', error);
      } finally {
        setIsLoading(false);
      }
    })();
  });

  // Stage handlers
  const handleAddStage = () => {
    const newStage: CompositionStage = {
      id: globalThis.crypto.randomUUID(),
      name: `Stage ${stages().length + 1}`,
      color: DEFAULT_PRESET_COLORS[stages().length % DEFAULT_PRESET_COLORS.length],
      order: stages().length,
    };
    setStages([...stages(), newStage]);
  };

  const handleDeleteStage = (index: number) => {
    if (stages().length <= 1) return;
    const updated = stages().filter((_, i) => i !== index);
    // Reorder remaining stages
    updated.forEach((s, i) => {
      s.order = i;
    });
    setStages(updated);
  };

  const startStageEdit = (index: number, name: string) => {
    setEditingStageIndex(index);
    setEditingStageName(name);
  };

  const saveStageEdit = (index: number) => {
    const name = editingStageName().trim();
    if (!name) {
      setEditingStageIndex(-1);
      return;
    }
    const updated = [...stages()];
    updated[index] = { ...updated[index], name };
    setStages(updated);
    setEditingStageIndex(-1);
  };

  const handleMoveStageUp = (index: number) => {
    if (index === 0) return;
    const updated = [...stages()];
    [updated[index - 1], updated[index]] = [updated[index], updated[index - 1]];
    // Update order values
    updated.forEach((s, i) => {
      s.order = i;
    });
    setStages(updated);
  };

  const handleMoveStageDown = (index: number) => {
    if (index >= stages().length - 1) return;
    const updated = [...stages()];
    [updated[index], updated[index + 1]] = [updated[index + 1], updated[index]];
    // Update order values
    updated.forEach((s, i) => {
      s.order = i;
    });
    setStages(updated);
  };

  const handleStageTargetDateChange = (index: number, date: string) => {
    const updated = [...stages()];
    updated[index] = { ...updated[index], targetDate: date || undefined };
    setStages(updated);
  };

  const handleStageTypeChange = (index: number, stageType: StageType) => {
    const updated = [...stages()];
    updated[index] = {
      ...updated[index],
      stageType,
      // Set defaultCollapsed to true for offramps
      defaultCollapsed: stageType === 'offramp' ? true : undefined,
    };
    setStages(updated);
  };

  const handleAddOfframpPreset = (preset: (typeof OFFRAMP_PRESETS)[number]) => {
    // Check if this preset already exists
    const exists = stages().some(
      (s) => s.name.toLowerCase() === preset.name.toLowerCase() && s.stageType === 'offramp'
    );
    if (exists) return;

    const newStage: CompositionStage = {
      id: globalThis.crypto.randomUUID(),
      name: preset.name,
      color: preset.color,
      order: stages().length,
      stageType: 'offramp',
      defaultCollapsed: true,
    };
    setStages([...stages(), newStage]);
  };

  const handleInitializeStages = () => {
    const defaultStages: CompositionStage[] = DEFAULT_COMPOSITION_STAGES.map((s) => ({
      ...s,
      id: globalThis.crypto.randomUUID(),
    }));
    setStages(defaultStages);
  };

  const handleSave = async () => {
    setIsSaving(true);
    try {
      // Get existing metadata to preserve isPinned, usageCount, lastUsedAt
      const existing = await LedgerService.getTagMetadata(props.tagName);

      await LedgerService.upsertTagMetadata({
        name: props.tagName,
        type: tagType(),
        color: color(),
        description: description().trim() || undefined,
        goal: tagType() === 'composition' ? goal().trim() || undefined : undefined,
        stages: tagType() === 'composition' ? stages() : undefined,
        startDate: tagType() === 'composition' ? startDate() || undefined : undefined,
        endDate: tagType() === 'composition' ? endDate() || undefined : undefined,
        status: tagType() === 'composition' ? status() : undefined,
        isArchived: isArchived(),
        // Preserve existing values or use defaults
        isPinned: existing?.isPinned ?? false,
        usageCount: existing?.usageCount ?? 0,
        lastUsedAt: existing?.lastUsedAt,
      });

      log.info(`Saved tag metadata: ${props.tagName}`);
      props.onSaved();
    } catch (error) {
      log.error('Failed to save tag metadata', error);
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async () => {
    try {
      await LedgerService.deleteTagMetadata(props.tagName);
      log.info(`Deleted tag metadata: ${props.tagName}`);
      props.onSaved();
    } catch (error) {
      log.error('Failed to delete tag metadata', error);
    }
  };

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

  // ESC key handler to close the modal
  createEffect(() => {
    if (!props.isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (showDeleteConfirm()) {
          setShowDeleteConfirm(false);
        } else {
          props.onClose();
        }
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    onCleanup(() => document.removeEventListener('keydown', handleKeyDown));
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
          if (e.target === e.currentTarget) props.onClose();
        }}
      >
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
          aria-labelledby="tag-enrichment-title"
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
            <div style={{ display: 'flex', 'align-items': 'center', gap: tempoDesign.spacing.sm }}>
              {/* Color picker integrated into tag icon */}
              <div style={{ position: 'relative' }}>
                <ColorPicker
                  value={color()}
                  onChange={setColor}
                  colors={DEFAULT_PRESET_COLORS}
                  aria-label="Tag color"
                  style={{
                    width: '36px',
                    height: '36px',
                    background: `${color()}20`,
                    display: 'flex',
                    'align-items': 'center',
                    'justify-content': 'center',
                  }}
                />
                {/* Tag icon overlay (non-interactive, for visual) */}
                <div
                  style={{
                    position: 'absolute',
                    inset: 0,
                    display: 'flex',
                    'align-items': 'center',
                    'justify-content': 'center',
                    'pointer-events': 'none',
                  }}
                >
                  <Tag size={18} color={color()} weight="duotone" />
                </div>
                {/* Dropdown indicator */}
                <div
                  style={{
                    position: 'absolute',
                    bottom: '0px',
                    right: '0px',
                    background: tempoDesign.colors.card,
                    'border-radius': tempoDesign.radius.full,
                    width: '14px',
                    height: '14px',
                    display: 'flex',
                    'align-items': 'center',
                    'justify-content': 'center',
                    'pointer-events': 'none',
                    border: `1px solid ${tempoDesign.colors.cardBorder}`,
                  }}
                >
                  <CaretDown size={10} color={tempoDesign.colors.mutedForeground} />
                </div>
              </div>
              <div>
                <h2
                  id="tag-enrichment-title"
                  style={{
                    margin: 0,
                    'font-size': tempoDesign.typography.sizes.lg,
                    'font-weight': tempoDesign.typography.weights.semibold,
                    color: tempoDesign.colors.foreground,
                  }}
                >
                  #{props.tagName}
                </h2>
                <p
                  style={{
                    margin: 0,
                    'font-size': tempoDesign.typography.sizes.xs,
                    color: tempoDesign.colors.mutedForeground,
                  }}
                >
                  {entryCount()} {entryCount() === 1 ? 'entry' : 'entries'}
                </p>
              </div>
            </div>
            <Button variant="ghost" size="icon" onClick={() => props.onClose()} aria-label="Close">
              <X size={20} />
            </Button>
          </div>

          {/* Content */}
          <Show
            when={!isLoading()}
            fallback={
              <div style={{ padding: tempoDesign.spacing.xl, 'text-align': 'center' }}>
                <p style={{ color: tempoDesign.colors.mutedForeground }}>Loading...</p>
              </div>
            }
          >
            <div
              style={{
                padding: tempoDesign.spacing.lg,
                display: 'flex',
                'flex-direction': 'column',
                gap: tempoDesign.spacing.xl,
              }}
            >
              {/* Tag Type Selection */}
              <div>
                <label style={labelStyle}>Type</label>
                <Grid columns={3} gap="sm">
                  <For each={TAG_TYPES}>
                    {(typeOption) => {
                      const isSelected = () => tagType() === typeOption.type;
                      const Icon = typeOption.icon;
                      const typeColor = TAG_TYPE_COLORS[typeOption.type];

                      return (
                        <button
                          onClick={() => {
                            setTagType(typeOption.type);
                            setColor(TAG_TYPE_COLORS[typeOption.type]);
                          }}
                          style={{
                            display: 'flex',
                            'flex-direction': 'column',
                            'align-items': 'center',
                            gap: tempoDesign.spacing.xs,
                            padding: tempoDesign.spacing.md,
                            background: isSelected()
                              ? `${typeColor}15`
                              : tempoDesign.colors.secondary,
                            border: `2px solid ${isSelected() ? typeColor : 'transparent'}`,
                            'border-radius': tempoDesign.radius.lg,
                            cursor: 'pointer',
                          }}
                        >
                          <Icon
                            size={24}
                            color={isSelected() ? typeColor : tempoDesign.colors.mutedForeground}
                            weight={isSelected() ? 'duotone' : 'regular'}
                          />
                          <span
                            style={{
                              'font-size': tempoDesign.typography.sizes.xs,
                              'font-weight': isSelected()
                                ? tempoDesign.typography.weights.semibold
                                : tempoDesign.typography.weights.normal,
                              color: isSelected()
                                ? typeColor
                                : tempoDesign.colors.secondaryForeground,
                            }}
                          >
                            {typeOption.label}
                          </span>
                        </button>
                      );
                    }}
                  </For>
                </Grid>
                <p
                  style={{
                    margin: `${tempoDesign.spacing.sm} 0 0`,
                    'font-size': tempoDesign.typography.sizes.xs,
                    color: tempoDesign.colors.mutedForeground,
                  }}
                >
                  {TAG_TYPES.find((t) => t.type === tagType())?.description}
                </p>
              </div>

              {/* Description */}
              <div>
                <label for="tag-description" style={labelStyle}>
                  Description
                </label>
                <textarea
                  id="tag-description"
                  value={description()}
                  onInput={(e) => setDescription(e.currentTarget.value)}
                  placeholder="What is this tag for?"
                  rows={2}
                  style={{ ...inputStyle, resize: 'vertical', 'min-height': '60px' }}
                  maxLength={500}
                />
              </div>

              {/* Composition-specific fields */}
              <Show when={tagType() === 'composition'}>
                <div
                  style={{
                    padding: tempoDesign.spacing.md,
                    background: tempoDesign.colors.secondary,
                    'border-radius': tempoDesign.radius.lg,
                    display: 'flex',
                    'flex-direction': 'column',
                    gap: tempoDesign.spacing.md,
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      'align-items': 'center',
                      gap: tempoDesign.spacing.sm,
                    }}
                  >
                    <Stack size={14} color={TAG_TYPE_COLORS.composition} />
                    <span
                      style={{
                        'font-size': tempoDesign.typography.sizes.sm,
                        'font-weight': tempoDesign.typography.weights.semibold,
                        color: tempoDesign.colors.mutedForeground,
                        'text-transform': 'uppercase',
                        'letter-spacing': '0.5px',
                      }}
                    >
                      Composition Settings
                    </span>
                  </div>

                  {/* Goal / Definition of Done */}
                  <div style={{ 'margin-bottom': tempoDesign.spacing.lg }}>
                    <label style={labelStyle}>
                      Goal / Definition of Done
                      <span
                        style={{
                          'font-weight': 'normal',
                          color: tempoDesign.colors.mutedForeground,
                          'margin-left': tempoDesign.spacing.xs,
                        }}
                      >
                        (What does success look like?)
                      </span>
                    </label>
                    <textarea
                      value={goal()}
                      onInput={(e) => setGoal(e.currentTarget.value)}
                      placeholder="e.g., Ship MVP with core features by end of Q1"
                      rows={3}
                      style={{
                        ...inputStyle,
                        resize: 'vertical',
                        'min-height': '80px',
                      }}
                    />
                  </div>

                  {/* Status */}
                  <div>
                    <label for="project-status" style={labelStyle}>
                      Status
                    </label>
                    <div
                      style={{ display: 'flex', gap: tempoDesign.spacing.sm, 'flex-wrap': 'wrap' }}
                    >
                      <For each={STATUS_OPTIONS}>
                        {(option) => {
                          const config = TAG_STATUS_CONFIG[option.value];
                          const isSelected = () => status() === option.value;
                          return (
                            <button
                              onClick={() => setStatus(option.value)}
                              style={{
                                padding: `${tempoDesign.spacing.xs} ${tempoDesign.spacing.md}`,
                                background: isSelected() ? config.bgColor : 'transparent',
                                border: `1px solid ${isSelected() ? config.color : tempoDesign.colors.input}`,
                                'border-radius': tempoDesign.radius.full,
                                'font-size': tempoDesign.typography.sizes.xs,
                                color: isSelected()
                                  ? config.color
                                  : tempoDesign.colors.mutedForeground,
                                cursor: 'pointer',
                              }}
                            >
                              {option.label}
                            </button>
                          );
                        }}
                      </For>
                    </div>
                  </div>

                  {/* Dates */}
                  <Grid columns={2} gap="md">
                    <div>
                      <label for="project-start" style={labelStyle}>
                        Start Date
                      </label>
                      <input
                        id="project-start"
                        type="date"
                        value={startDate()}
                        onInput={(e) => setStartDate(e.currentTarget.value)}
                        style={inputStyle}
                      />
                    </div>
                    <div>
                      <label for="project-end" style={labelStyle}>
                        End Date
                      </label>
                      <input
                        id="project-end"
                        type="date"
                        value={endDate()}
                        onInput={(e) => setEndDate(e.currentTarget.value)}
                        style={inputStyle}
                      />
                    </div>
                  </Grid>
                </div>
              </Show>

              {/* Stages Section (Compositions only) */}
              <Show when={tagType() === 'composition'}>
                <div
                  style={{
                    padding: tempoDesign.spacing.md,
                    background: tempoDesign.colors.secondary,
                    'border-radius': tempoDesign.radius.lg,
                    display: 'flex',
                    'flex-direction': 'column',
                    gap: tempoDesign.spacing.md,
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      'align-items': 'center',
                      'justify-content': 'space-between',
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        'align-items': 'center',
                        gap: tempoDesign.spacing.sm,
                      }}
                    >
                      <ListBullets size={14} color={TAG_TYPE_COLORS.composition} />
                      <span
                        style={{
                          'font-size': tempoDesign.typography.sizes.sm,
                          'font-weight': tempoDesign.typography.weights.semibold,
                          color: tempoDesign.colors.mutedForeground,
                          'text-transform': 'uppercase',
                          'letter-spacing': '0.5px',
                        }}
                      >
                        Stages
                      </span>
                    </div>
                    <Button variant="ghost" size="sm" onClick={handleAddStage}>
                      <Plus size={14} />
                      Add Stage
                    </Button>
                  </div>

                  {/* Stages List */}
                  <div
                    style={{
                      display: 'flex',
                      'flex-direction': 'column',
                      gap: tempoDesign.spacing.sm,
                    }}
                  >
                    <For each={stages()}>
                      {(stage, index) => (
                        <div
                          style={{
                            display: 'flex',
                            'align-items': 'center',
                            gap: tempoDesign.spacing.sm,
                            padding: tempoDesign.spacing.sm,
                            background: tempoDesign.colors.background,
                            'border-radius': tempoDesign.radius.md,
                            border: `1px solid ${tempoDesign.colors.cardBorder}`,
                          }}
                        >
                          {/* Move up/down buttons */}
                          <div
                            style={{
                              display: 'flex',
                              'flex-direction': 'column',
                              gap: '2px',
                            }}
                          >
                            <button
                              onClick={() => handleMoveStageUp(index())}
                              disabled={index() === 0}
                              style={{
                                padding: '2px',
                                background: 'transparent',
                                border: 'none',
                                cursor: index() === 0 ? 'not-allowed' : 'pointer',
                                opacity: index() === 0 ? 0.3 : 1,
                                color: tempoDesign.colors.mutedForeground,
                              }}
                              title="Move up"
                            >
                              <CaretUp size={12} />
                            </button>
                            <button
                              onClick={() => handleMoveStageDown(index())}
                              disabled={index() === stages().length - 1}
                              style={{
                                padding: '2px',
                                background: 'transparent',
                                border: 'none',
                                cursor: index() === stages().length - 1 ? 'not-allowed' : 'pointer',
                                opacity: index() === stages().length - 1 ? 0.3 : 1,
                                color: tempoDesign.colors.mutedForeground,
                              }}
                              title="Move down"
                            >
                              <CaretDown size={12} />
                            </button>
                          </div>

                          {/* Color picker */}
                          <ColorPicker
                            value={stage.color || '#6B7280'}
                            onChange={(newColor) => {
                              const updated = [...stages()];
                              updated[index()] = { ...updated[index()], color: newColor };
                              setStages(updated);
                            }}
                            colors={DEFAULT_PRESET_COLORS}
                            size="sm"
                            aria-label={`Color for ${stage.name}`}
                          />

                          {/* Stage name (editable) */}
                          <Show
                            when={editingStageIndex() !== index()}
                            fallback={
                              <input
                                type="text"
                                value={editingStageName()}
                                onInput={(e) => setEditingStageName(e.currentTarget.value)}
                                onBlur={() => saveStageEdit(index())}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') saveStageEdit(index());
                                  if (e.key === 'Escape') setEditingStageIndex(-1);
                                }}
                                style={{
                                  flex: 1,
                                  'min-width': '80px',
                                  padding: tempoDesign.spacing.xs,
                                  background: 'transparent',
                                  border: `1px solid ${tempoDesign.colors.primary}`,
                                  'border-radius': tempoDesign.radius.sm,
                                  'font-size': tempoDesign.typography.sizes.sm,
                                  color: tempoDesign.colors.foreground,
                                  outline: 'none',
                                }}
                                autofocus
                              />
                            }
                          >
                            <span
                              onClick={() => startStageEdit(index(), stage.name)}
                              style={{
                                flex: 1,
                                'min-width': '80px',
                                'font-size': tempoDesign.typography.sizes.sm,
                                color: tempoDesign.colors.foreground,
                                cursor: 'text',
                              }}
                            >
                              {stage.name}
                            </span>
                          </Show>

                          {/* Stage Type Dropdown */}
                          <select
                            value={stage.stageType || 'active'}
                            onChange={(e) =>
                              handleStageTypeChange(index(), e.currentTarget.value as StageType)
                            }
                            style={{
                              padding: '4px 8px',
                              background: tempoDesign.colors.background,
                              border: `1px solid ${tempoDesign.colors.input}`,
                              'border-radius': tempoDesign.radius.sm,
                              'font-size': tempoDesign.typography.sizes.xs,
                              color:
                                STAGE_TYPE_OPTIONS.find(
                                  (o) => o.value === (stage.stageType || 'active')
                                )?.color || tempoDesign.colors.foreground,
                              cursor: 'pointer',
                              'min-width': '80px',
                            }}
                          >
                            <For each={STAGE_TYPE_OPTIONS}>
                              {(option) => <option value={option.value}>{option.label}</option>}
                            </For>
                          </select>

                          {/* Target date input (only for non-offramp stages) */}
                          <Show when={(stage.stageType || 'active') !== 'offramp'}>
                            <div
                              style={{
                                display: 'flex',
                                'align-items': 'center',
                                gap: tempoDesign.spacing.xs,
                              }}
                            >
                              <CalendarBlank size={14} color={tempoDesign.colors.mutedForeground} />
                              <input
                                type="date"
                                value={stage.targetDate || ''}
                                onInput={(e) =>
                                  handleStageTargetDateChange(index(), e.currentTarget.value)
                                }
                                style={{
                                  padding: '4px 8px',
                                  background: tempoDesign.colors.background,
                                  border: `1px solid ${tempoDesign.colors.input}`,
                                  'border-radius': tempoDesign.radius.sm,
                                  'font-size': tempoDesign.typography.sizes.xs,
                                  color: tempoDesign.colors.foreground,
                                }}
                              />
                            </div>
                          </Show>

                          {/* Delete button */}
                          <button
                            onClick={() => handleDeleteStage(index())}
                            disabled={stages().length <= 1}
                            style={{
                              display: 'flex',
                              'align-items': 'center',
                              'justify-content': 'center',
                              width: '28px',
                              height: '28px',
                              background: 'transparent',
                              border: 'none',
                              'border-radius': tempoDesign.radius.sm,
                              cursor: stages().length <= 1 ? 'not-allowed' : 'pointer',
                              opacity: stages().length <= 1 ? 0.3 : 1,
                              color: tempoDesign.colors.mutedForeground,
                              'flex-shrink': 0,
                            }}
                            aria-label={`Delete ${stage.name}`}
                          >
                            <Trash size={14} />
                          </button>
                        </div>
                      )}
                    </For>
                  </div>

                  {/* Initialize defaults button if no stages */}
                  <Show when={stages().length === 0}>
                    <Button variant="secondary" onClick={handleInitializeStages}>
                      Initialize Default Stages
                    </Button>
                  </Show>

                  {/* Offramp Presets */}
                  <div
                    style={{
                      'margin-top': tempoDesign.spacing.md,
                      'padding-top': tempoDesign.spacing.md,
                      'border-top': `1px solid ${tempoDesign.colors.cardBorder}`,
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        'align-items': 'center',
                        gap: tempoDesign.spacing.sm,
                        'margin-bottom': tempoDesign.spacing.sm,
                      }}
                    >
                      <Funnel size={14} color="#6B7280" />
                      <span
                        style={{
                          'font-size': tempoDesign.typography.sizes.xs,
                          color: tempoDesign.colors.mutedForeground,
                        }}
                      >
                        Quick add offramp lanes (for rejected, canceled items):
                      </span>
                    </div>
                    <div
                      style={{
                        display: 'flex',
                        'flex-wrap': 'wrap',
                        gap: tempoDesign.spacing.xs,
                      }}
                    >
                      <For each={OFFRAMP_PRESETS}>
                        {(preset) => {
                          const alreadyExists = () =>
                            stages().some(
                              (s) =>
                                s.name.toLowerCase() === preset.name.toLowerCase() &&
                                s.stageType === 'offramp'
                            );
                          return (
                            <button
                              onClick={() => handleAddOfframpPreset(preset)}
                              disabled={alreadyExists()}
                              style={{
                                display: 'flex',
                                'align-items': 'center',
                                gap: '4px',
                                padding: '4px 8px',
                                background: alreadyExists()
                                  ? tempoDesign.colors.secondary
                                  : `${preset.color}15`,
                                border: `1px solid ${alreadyExists() ? tempoDesign.colors.cardBorder : preset.color}40`,
                                'border-radius': tempoDesign.radius.sm,
                                'font-size': '11px',
                                color: alreadyExists()
                                  ? tempoDesign.colors.mutedForeground
                                  : preset.color,
                                cursor: alreadyExists() ? 'not-allowed' : 'pointer',
                                opacity: alreadyExists() ? 0.5 : 1,
                                transition: `all ${tempoDesign.transitions.fast}`,
                              }}
                            >
                              <Plus size={10} />
                              {preset.name}
                            </button>
                          );
                        }}
                      </For>
                    </div>
                  </div>
                </div>
              </Show>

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
                <div
                  style={{ display: 'flex', 'align-items': 'center', gap: tempoDesign.spacing.sm }}
                >
                  <Archive size={18} color={tempoDesign.colors.mutedForeground} />
                  <div>
                    <p
                      style={{
                        margin: 0,
                        'font-size': tempoDesign.typography.sizes.sm,
                        color: tempoDesign.colors.foreground,
                      }}
                    >
                      Archive Tag
                    </p>
                    <p
                      style={{
                        margin: 0,
                        'font-size': tempoDesign.typography.sizes.xs,
                        color: tempoDesign.colors.mutedForeground,
                      }}
                    >
                      Hidden from default views
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setIsArchived(!isArchived())}
                  style={{
                    width: '44px',
                    height: '24px',
                    background: isArchived()
                      ? tempoDesign.colors.primary
                      : tempoDesign.colors.border,
                    'border-radius': tempoDesign.radius.full,
                    border: 'none',
                    cursor: 'pointer',
                    position: 'relative',
                  }}
                  role="switch"
                  aria-checked={isArchived()}
                >
                  <div
                    style={{
                      position: 'absolute',
                      top: '2px',
                      left: isArchived() ? '22px' : '2px',
                      width: '20px',
                      height: '20px',
                      background: tempoDesign.colors.foreground,
                      'border-radius': tempoDesign.radius.full,
                      transition: `left ${tempoDesign.transitions.fast}`,
                    }}
                  />
                </button>
              </div>

              {/* Delete confirmation */}
              <Show when={existingMetadata() && showDeleteConfirm()}>
                <div
                  style={{
                    padding: tempoDesign.spacing.md,
                    background: `${tempoDesign.colors.destructive}15`,
                    border: `1px solid ${tempoDesign.colors.destructive}40`,
                    'border-radius': tempoDesign.radius.lg,
                  }}
                >
                  <p
                    style={{
                      margin: `0 0 ${tempoDesign.spacing.sm}`,
                      'font-size': tempoDesign.typography.sizes.sm,
                      color: tempoDesign.colors.destructive,
                    }}
                  >
                    Remove enrichment? The tag will remain on entries but lose its metadata.
                  </p>
                  <div
                    style={{
                      display: 'flex',
                      gap: tempoDesign.spacing.sm,
                      'justify-content': 'flex-end',
                    }}
                  >
                    <Button variant="ghost" size="sm" onClick={() => setShowDeleteConfirm(false)}>
                      Cancel
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={handleDelete}
                      style={{
                        color: tempoDesign.colors.destructive,
                        'border-color': tempoDesign.colors.destructive,
                      }}
                    >
                      <Trash size={14} />
                      Remove
                    </Button>
                  </div>
                </div>
              </Show>
            </div>
          </Show>

          {/* Footer */}
          <div
            style={{
              display: 'flex',
              'justify-content': 'space-between',
              padding: tempoDesign.spacing.lg,
              'border-top': `1px solid ${tempoDesign.colors.cardBorder}`,
            }}
          >
            <Show when={existingMetadata() && !showDeleteConfirm()}>
              <Button
                variant="ghost"
                onClick={() => setShowDeleteConfirm(true)}
                style={{ color: tempoDesign.colors.destructive }}
              >
                <Trash size={14} />
                Remove Enrichment
              </Button>
            </Show>
            <Show when={!existingMetadata() || showDeleteConfirm()}>
              <div />
            </Show>

            <div style={{ display: 'flex', gap: tempoDesign.spacing.sm }}>
              <Button variant="ghost" onClick={() => props.onClose()}>
                Cancel
              </Button>
              <Button variant="default" onClick={handleSave} disabled={isSaving()}>
                <FloppyDisk size={16} />
                {isSaving() ? 'Saving...' : 'Save'}
              </Button>
            </div>
          </div>
        </div>
      </div>
    </Show>
  );
};
