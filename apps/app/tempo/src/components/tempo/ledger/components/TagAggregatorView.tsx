/**
 * Tag Aggregator View
 *
 * Displays all entries with a specific tag in an aggregated view.
 * - Projects: Kanban board with stages
 * - Collections: Grouped list by entry type
 * - Tags: Simple filtered list
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import {
  Component,
  Show,
  For,
  createSignal,
  createEffect,
  createMemo,
  onCleanup,
  Switch,
  Match,
} from 'solid-js';
import {
  ArrowLeft,
  Pencil,
  User,
  Buildings,
  CalendarBlank,
  MapPin,
  Cube,
  Tag,
  Folder,
  Stack,
  Clock,
  ListBullets,
  Star,
  CheckSquare,
  X,
} from 'phosphor-solid';
import { useNavigate } from '@tanstack/solid-router';
import { useOnboarding } from '../../onboarding';
import { tempoDesign } from '../../theme/tempo-design';
import { Grid } from '@shared/ui';
import { Button } from '../../ui/button';
import { NeoCheckbox } from '../../ui/neo-checkbox';
import { LedgerService } from '../services/ledger.service';
import { RichText } from '../../shared';
import { TagChip } from '../../shared/components/TagChip';
import {
  type LedgerEntry,
  type LedgerRelation,
  type TagMetadata,
  type EntryCompositionPosition,
  type LedgerEntryType,
  TAG_TYPE_COLORS,
  TAG_STATUS_CONFIG,
} from '@shared/core';
import { logger } from '@shared/auth';
import { TagService, type TagUsageStats } from '../../shared';
import { ActivityService } from '../services/activity.service';
import type { QueueTask } from '../../queue/types';
import { formatDuration } from '../../queue/types';
import { parseTagMentions } from '@shared/core';
import { CompositionDashboard } from './CompositionDashboard';
import { CollectionGraphView } from './CollectionGraphView';
import { TagMentionsPanel } from './TagMentionsPanel';
import { BulkActionsBar } from './BulkActionsBar';
import { BulkTagModal, type BulkTagMode } from '../modals/BulkTagModal';
import { BulkStatusModal } from '../modals/BulkStatusModal';
import { BulkLinkModal } from '../modals/BulkLinkModal';
import { tempoToast } from '../../ui/toast-store';

const log = logger.create('TagAggregatorView');

export interface TagAggregatorViewProps {
  tagName: string;
  onBack: () => void;
  onEntryClick: (entryId: string) => void;
  onEditTag: () => void;
  refreshTrigger?: number;
}

const ENTRY_TYPE_COLORS: Record<LedgerEntryType, string> = {
  person: '#3B82F6',
  organization: '#8B5CF6',
  event: '#EC4899',
  place: '#10B981',
  thing: '#F59E0B',
};

const ENTRY_TYPE_ICONS: Record<LedgerEntryType, typeof User> = {
  person: User,
  organization: Buildings,
  event: CalendarBlank,
  place: MapPin,
  thing: Cube,
};

const ENTRY_TYPE_LABELS_PLURAL: Record<LedgerEntryType, string> = {
  person: 'People',
  organization: 'Organizations',
  event: 'Events',
  place: 'Places',
  thing: 'Things',
};

export const TagAggregatorView: Component<TagAggregatorViewProps> = (props) => {
  const navigate = useNavigate();
  const [metadata, setMetadata] = createSignal<TagMetadata | null>(null);
  const [entries, setEntries] = createSignal<LedgerEntry[]>([]);
  const [positions, setPositions] = createSignal<Map<string, EntryCompositionPosition[]>>(
    new Map()
  );
  const [unpositioned, setUnpositioned] = createSignal<LedgerEntry[]>([]);
  const [isLoading, setIsLoading] = createSignal(true);
  const [tasks, setTasks] = createSignal<QueueTask[]>([]);
  const [tagStats, setTagStats] = createSignal<TagUsageStats | null>(null);
  const [relations, setRelations] = createSignal<LedgerRelation[]>([]);
  const [collectionViewMode, setCollectionViewMode] = createSignal<'grid' | 'graph'>('grid');
  const [isPinned, setIsPinned] = createSignal(false);

  // Navigation handlers
  const handleMentionClick = (entryId: string) => {
    navigate({ to: `/tempo/ledger/${entryId}` });
  };

  const handleTagClick = (tagName: string) => {
    navigate({ to: `/tempo/ledger/tag/${encodeURIComponent(tagName)}` });
  };

  // ===========================================================================
  // SELECTION STATE
  // ===========================================================================
  const [selectionMode, setSelectionMode] = createSignal(false);
  const [selectedIds, setSelectedIds] = createSignal<Set<string>>(new Set());

  // Bulk action modal state
  const [showBulkTagModal, setShowBulkTagModal] = createSignal(false);
  const [bulkTagMode, setBulkTagMode] = createSignal<BulkTagMode>('add');
  const [showBulkStatusModal, setShowBulkStatusModal] = createSignal(false);
  const [showBulkLinkModal, setShowBulkLinkModal] = createSignal(false);

  // ===========================================================================
  // SELECTION HELPERS
  // ===========================================================================
  const toggleSelectionMode = () => {
    if (selectionMode()) {
      setSelectionMode(false);
      setSelectedIds(new Set<string>());
    } else {
      setSelectionMode(true);
    }
  };

  const toggleEntrySelection = (entryId: string) => {
    setSelectedIds((prev) => {
      const next = new Set<string>(prev);
      if (next.has(entryId)) {
        next.delete(entryId);
      } else {
        next.add(entryId);
      }
      return next;
    });
  };

  const selectAll = () => {
    const allIds = entries().map((e) => e.id);
    setSelectedIds(new Set<string>(allIds));
  };

  const selectedCount = () => selectedIds().size;

  // Get selected entries
  const selectedEntries = () => entries().filter((e) => selectedIds().has(e.id));

  // Exit selection mode on Escape
  createEffect(() => {
    if (selectionMode()) {
      const handleKeyDown = (e: KeyboardEvent) => {
        if (e.key === 'Escape') {
          toggleSelectionMode();
        }
      };
      document.addEventListener('keydown', handleKeyDown);
      onCleanup(() => document.removeEventListener('keydown', handleKeyDown));
    }
  });

  // ===========================================================================
  // BULK ACTION HANDLERS
  // ===========================================================================
  const openAddTagModal = () => {
    setBulkTagMode('add');
    setShowBulkTagModal(true);
  };

  const openRemoveTagModal = () => {
    setBulkTagMode('remove');
    setShowBulkTagModal(true);
  };

  const openStatusModal = () => {
    setShowBulkStatusModal(true);
  };

  const openLinkModal = () => {
    setShowBulkLinkModal(true);
  };

  const handleBulkTagComplete = (modifiedCount: number) => {
    log.info(`Bulk tag operation complete: ${modifiedCount} entries modified`);
    setShowBulkTagModal(false);
    toggleSelectionMode();
    void loadData();
    const action = bulkTagMode() === 'add' ? 'added to' : 'removed from';
    tempoToast.success(
      `Tag ${action} ${modifiedCount} ${modifiedCount === 1 ? 'entry' : 'entries'}`
    );
  };

  const handleBulkStatusComplete = (modifiedCount: number) => {
    log.info(`Bulk status operation complete: ${modifiedCount} entries modified`);
    setShowBulkStatusModal(false);
    toggleSelectionMode();
    void loadData();
    tempoToast.success(
      `Status updated for ${modifiedCount} ${modifiedCount === 1 ? 'entry' : 'entries'}`
    );
  };

  const handleBulkLinkComplete = (createdCount: number) => {
    log.info(`Bulk link operation complete: ${createdCount} links created`);
    setShowBulkLinkModal(false);
    toggleSelectionMode();
    void loadData();
    tempoToast.success(`Created ${createdCount} ${createdCount === 1 ? 'link' : 'links'}`);
  };

  // Load data function - can be called to refresh
  const loadData = async () => {
    if (!props.tagName) return;

    setIsLoading(true);
    try {
      const [meta, taggedEntries, projectPositions, unpos, taggedTasks, stats] = await Promise.all([
        LedgerService.getTagMetadata(props.tagName),
        LedgerService.getEntriesByTag(props.tagName),
        LedgerService.getProjectPositions(props.tagName),
        LedgerService.getUnpositionedProjectEntries(props.tagName),
        // Use getAllTasksByTag to include completed tasks (important for Composition views)
        TagService.getAllTasksByTag(props.tagName),
        TagService.getTagStats(props.tagName),
      ]);

      setMetadata(meta);
      setEntries(taggedEntries);
      setPositions(projectPositions);
      setUnpositioned(unpos);
      setTasks(taggedTasks);
      setTagStats(stats);
      setIsPinned(meta?.isPinned ?? false);

      // Fetch relations for collection graph view
      if (taggedEntries.length > 0) {
        const entryRelations = await LedgerService.getRelationsForEntries(
          taggedEntries.map((e) => e.id)
        );
        setRelations(entryRelations);
      } else {
        setRelations([]);
      }
    } catch (error) {
      log.error('Failed to load tag data', error);
    } finally {
      setIsLoading(false);
    }
  };

  // Initial load and reload on tag change
  createEffect(() => {
    if (props.tagName) {
      loadData();
    }
  });

  // Reload when refresh trigger changes
  createEffect(() => {
    const trigger = props.refreshTrigger;
    if (trigger !== undefined && trigger > 0) {
      loadData();
    }
  });

  const tagType = () => metadata()?.type || 'tag';
  const tagColor = () => metadata()?.color || TAG_TYPE_COLORS[tagType()];

  // Trigger sub-view walkthrough when tag type is determined
  const onboarding = useOnboarding();
  createEffect(() => {
    const type = tagType();
    if (!metadata()) return; // Wait for data to load
    const group =
      type === 'composition' ? 'composition' : type === 'collection' ? 'collection' : 'tag-view';
    onboarding?.triggerSubViewWalkthrough(group);
  });
  const stages = () => metadata()?.stages || [];

  // Toggle pin state
  const togglePin = async () => {
    try {
      if (isPinned()) {
        await LedgerService.unpinTag(props.tagName);
        setIsPinned(false);
      } else {
        await LedgerService.pinTag(props.tagName);
        setIsPinned(true);
      }
    } catch (error) {
      log.error('Failed to toggle pin', error);
    }
  };

  // Group entries by type for collection view
  const entriesByType = createMemo(() => {
    const grouped = new Map<LedgerEntryType, LedgerEntry[]>();
    for (const entry of entries()) {
      if (!grouped.has(entry.type)) {
        grouped.set(entry.type, []);
      }
      grouped.get(entry.type)!.push(entry);
    }
    return grouped;
  });

  // Get entries for a specific stage
  const getStageEntries = (stageId: string): LedgerEntry[] => {
    const stagePositions = positions().get(stageId) || [];
    const entryMap = new Map(entries().map((e) => [e.id, e]));
    return stagePositions
      .sort((a, b) => a.order - b.order)
      .map((p) => entryMap.get(p.entryId))
      .filter((e): e is LedgerEntry => e !== undefined);
  };

  // Move entry to stage (for drag & drop in future, or quick action)
  const handleMoveToStage = async (entryId: string, stageId: string) => {
    try {
      // Get entry and current position before move
      const entry = entries().find((e) => e.id === entryId);
      const currentStageId = Array.from(positions().entries()).find(([, posArr]) =>
        posArr.some((p) => p.entryId === entryId)
      )?.[0];
      const currentStage = currentStageId ? stages().find((s) => s.id === currentStageId) : null;

      const stageEntries = getStageEntries(stageId);
      await LedgerService.moveEntryInProject(entryId, props.tagName, stageId, stageEntries.length);

      // Log activity after successful move
      const targetStage = stages().find((s) => s.id === stageId);
      if (entry && targetStage) {
        ActivityService.logStageMoved(
          props.tagName,
          entryId,
          entry.name,
          currentStage?.name || 'Inbox',
          targetStage.name
        );
      }

      // Reload positions
      const newPositions = await LedgerService.getProjectPositions(props.tagName);
      const newUnpos = await LedgerService.getUnpositionedProjectEntries(props.tagName);
      setPositions(newPositions);
      setUnpositioned(newUnpos);
    } catch (error) {
      log.error('Failed to move entry', error);
    }
  };

  // Entry card component with selection support
  const EntryCard: Component<{ entry: LedgerEntry; compact?: boolean }> = (cardProps) => {
    const Icon = ENTRY_TYPE_ICONS[cardProps.entry.type];
    const color = ENTRY_TYPE_COLORS[cardProps.entry.type];
    const isSelected = () => selectedIds().has(cardProps.entry.id);

    const handleClick = () => {
      if (selectionMode()) {
        toggleEntrySelection(cardProps.entry.id);
      } else {
        props.onEntryClick(cardProps.entry.id);
      }
    };

    return (
      <button
        onClick={handleClick}
        style={{
          display: 'flex',
          'align-items': 'center',
          gap: tempoDesign.spacing.sm,
          width: '100%',
          padding: cardProps.compact ? tempoDesign.spacing.sm : tempoDesign.spacing.md,
          background: isSelected() ? `${tempoDesign.colors.primary}10` : tempoDesign.colors.card,
          border: `1px solid ${isSelected() ? tempoDesign.colors.primary : tempoDesign.colors.cardBorder}`,
          'border-radius': tempoDesign.radius.md,
          cursor: 'pointer',
          'text-align': 'left',
          transition: `all ${tempoDesign.transitions.fast}`,
        }}
        onMouseEnter={(e) => {
          if (!isSelected()) {
            e.currentTarget.style.borderColor = color;
          }
        }}
        onMouseLeave={(e) => {
          if (!isSelected()) {
            e.currentTarget.style.borderColor = tempoDesign.colors.cardBorder;
          }
        }}
      >
        {/* Checkbox when in selection mode */}
        <Show when={selectionMode()}>
          <div
            onClick={(e) => {
              e.stopPropagation();
              toggleEntrySelection(cardProps.entry.id);
            }}
            style={{ 'flex-shrink': 0 }}
          >
            <NeoCheckbox
              checked={isSelected()}
              onChange={() => toggleEntrySelection(cardProps.entry.id)}
            />
          </div>
        </Show>

        <div
          style={{
            width: cardProps.compact ? '28px' : '32px',
            height: cardProps.compact ? '28px' : '32px',
            display: 'flex',
            'align-items': 'center',
            'justify-content': 'center',
            background: `${color}20`,
            'border-radius': tempoDesign.radius.sm,
            'flex-shrink': 0,
          }}
        >
          <Icon size={cardProps.compact ? 14 : 16} color={color} weight="duotone" />
        </div>
        <div style={{ flex: 1, 'min-width': 0 }}>
          <p
            style={{
              margin: 0,
              'font-size': cardProps.compact
                ? tempoDesign.typography.sizes.xs
                : tempoDesign.typography.sizes.sm,
              'font-weight': tempoDesign.typography.weights.medium,
              color: tempoDesign.colors.foreground,
              'white-space': 'nowrap',
              overflow: 'hidden',
              'text-overflow': 'ellipsis',
            }}
          >
            {cardProps.entry.name}
          </p>
        </div>
      </button>
    );
  };

  // For projects, render ProjectDashboard; for collections/tags, render existing view
  return (
    <Show
      when={tagType() === 'composition' && metadata()}
      fallback={
        <div style={{ display: 'flex', 'flex-direction': 'column', height: '100%' }}>
          {/* Header */}
          <div
            data-onboarding-id="tempo-tag-view-header"
            style={{
              display: 'flex',
              'align-items': 'center',
              gap: tempoDesign.spacing.md,
              padding: tempoDesign.spacing.lg,
              'border-bottom': `1px solid ${tempoDesign.colors.cardBorder}`,
              background: tempoDesign.colors.card,
            }}
          >
            <button
              onClick={props.onBack}
              style={{
                display: 'flex',
                'align-items': 'center',
                'justify-content': 'center',
                width: '36px',
                height: '36px',
                background: tempoDesign.colors.secondary,
                border: 'none',
                'border-radius': tempoDesign.radius.md,
                cursor: 'pointer',
                color: tempoDesign.colors.foreground,
              }}
              aria-label="Go back"
            >
              <ArrowLeft size={20} />
            </button>

            <div
              style={{
                width: '40px',
                height: '40px',
                display: 'flex',
                'align-items': 'center',
                'justify-content': 'center',
                background: `${tagColor()}20`,
                'border-radius': tempoDesign.radius.md,
              }}
            >
              <Switch>
                <Match when={tagType() === 'composition'}>
                  <Stack size={22} color={tagColor()} weight="duotone" />
                </Match>
                <Match when={tagType() === 'collection'}>
                  <Folder size={22} color={tagColor()} weight="duotone" />
                </Match>
                <Match when={tagType() === 'tag'}>
                  <Tag size={22} color={tagColor()} weight="duotone" />
                </Match>
              </Switch>
            </div>

            <div style={{ flex: 1 }}>
              <h1
                style={{
                  margin: 0,
                  'font-size': tempoDesign.typography.sizes.xl,
                  'font-weight': tempoDesign.typography.weights.semibold,
                  color: tempoDesign.colors.foreground,
                }}
              >
                {props.tagName}
              </h1>
              <div
                style={{ display: 'flex', 'align-items': 'center', gap: tempoDesign.spacing.sm }}
              >
                <span
                  style={{
                    'font-size': tempoDesign.typography.sizes.sm,
                    color: tempoDesign.colors.mutedForeground,
                  }}
                >
                  {entries().length} {entries().length === 1 ? 'entry' : 'entries'}
                  <Show when={tasks().length > 0}>
                    {' '}
                    &middot; {tasks().length} {tasks().length === 1 ? 'task' : 'tasks'}
                  </Show>
                </span>
                <Show when={metadata()?.status}>
                  {(status) => {
                    const config = TAG_STATUS_CONFIG[status()];
                    return (
                      <span
                        style={{
                          padding: `2px ${tempoDesign.spacing.sm}`,
                          background: config.bgColor,
                          color: config.color,
                          'border-radius': tempoDesign.radius.full,
                          'font-size': tempoDesign.typography.sizes.xs,
                          'font-weight': tempoDesign.typography.weights.medium,
                        }}
                      >
                        {config.label}
                      </span>
                    );
                  }}
                </Show>
              </div>
            </div>

            {/* Select button - only show when there are entries */}
            <Show when={entries().length > 0}>
              <button
                onClick={toggleSelectionMode}
                style={{
                  display: 'flex',
                  'align-items': 'center',
                  gap: '6px',
                  padding: '8px 12px',
                  'border-radius': tempoDesign.radius.md,
                  border: selectionMode()
                    ? `1px solid ${tempoDesign.colors.primary}`
                    : `1px solid ${tempoDesign.colors.border}`,
                  background: selectionMode() ? `${tempoDesign.colors.primary}15` : 'transparent',
                  color: selectionMode()
                    ? tempoDesign.colors.primary
                    : tempoDesign.colors.mutedForeground,
                  'font-size': tempoDesign.typography.sizes.sm,
                  'font-weight': tempoDesign.typography.weights.medium,
                  'font-family': tempoDesign.typography.fontFamily,
                  cursor: 'pointer',
                  'flex-shrink': 0,
                  transition: `all ${tempoDesign.transitions.fast}`,
                }}
                aria-label={selectionMode() ? 'Exit selection mode' : 'Enter selection mode'}
                title={selectionMode() ? 'Exit selection mode (Esc)' : 'Select multiple entries'}
              >
                <Show when={selectionMode()} fallback={<CheckSquare size={16} />}>
                  <X size={16} />
                </Show>
                {selectionMode() ? 'Cancel' : 'Select'}
              </button>
            </Show>

            {/* Pin button */}
            <button
              onClick={togglePin}
              style={{
                display: 'flex',
                'align-items': 'center',
                'justify-content': 'center',
                width: '36px',
                height: '36px',
                background: isPinned() ? '#F59E0B20' : tempoDesign.colors.secondary,
                border: isPinned() ? '1px solid #F59E0B40' : 'none',
                'border-radius': tempoDesign.radius.md,
                cursor: 'pointer',
                color: isPinned() ? '#F59E0B' : tempoDesign.colors.mutedForeground,
                transition: `all ${tempoDesign.transitions.fast}`,
              }}
              title={isPinned() ? 'Unpin tag' : 'Pin tag'}
            >
              <Star size={18} weight={isPinned() ? 'fill' : 'regular'} />
            </button>

            <Button variant="ghost" onClick={props.onEditTag}>
              <Pencil size={16} />
              Edit
            </Button>
          </div>

          {/* Description */}
          <Show when={metadata()?.description}>
            <div
              style={{
                padding: tempoDesign.spacing.lg,
                background: tempoDesign.colors.secondary,
                'border-bottom': `1px solid ${tempoDesign.colors.cardBorder}`,
              }}
            >
              <p
                style={{
                  margin: 0,
                  'font-size': tempoDesign.typography.sizes.sm,
                  color: tempoDesign.colors.mutedForeground,
                }}
              >
                {metadata()?.description}
              </p>
            </div>
          </Show>

          {/* Tasks Section */}
          <Show when={tasks().length > 0}>
            <div
              data-onboarding-id="tempo-tag-view-tasks"
              style={{
                padding: tempoDesign.spacing.lg,
                'border-bottom': `1px solid ${tempoDesign.colors.cardBorder}`,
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
                <ListBullets size={16} color={tempoDesign.colors.primary} />
                <span
                  style={{
                    'font-size': tempoDesign.typography.sizes.sm,
                    'font-weight': tempoDesign.typography.weights.semibold,
                    color: tempoDesign.colors.foreground,
                  }}
                >
                  Tasks
                </span>
                <span
                  style={{
                    'font-size': tempoDesign.typography.sizes.xs,
                    color: tempoDesign.colors.mutedForeground,
                  }}
                >
                  {tasks().length} &middot;{' '}
                  {formatDuration(tasks().reduce((sum, t) => sum + t.duration, 0))}
                </span>
              </div>
              <div
                style={{
                  display: 'flex',
                  'flex-direction': 'column',
                  gap: tempoDesign.spacing.sm,
                }}
              >
                <For each={tasks()}>
                  {(task) => (
                    <div
                      style={{
                        display: 'flex',
                        'align-items': 'center',
                        gap: tempoDesign.spacing.sm,
                        padding: tempoDesign.spacing.sm,
                        background: tempoDesign.colors.card,
                        border: `1px solid ${tempoDesign.colors.cardBorder}`,
                        'border-radius': tempoDesign.radius.md,
                      }}
                    >
                      <div
                        style={{
                          width: '4px',
                          height: '100%',
                          'min-height': '32px',
                          'border-radius': '2px',
                          background: task.isFrog
                            ? tempoDesign.colors.frog
                            : tempoDesign.colors.primary,
                        }}
                      />
                      <div style={{ flex: 1, 'min-width': 0 }}>
                        <div
                          style={{
                            'font-size': tempoDesign.typography.sizes.sm,
                            color: tempoDesign.colors.foreground,
                            'white-space': 'nowrap',
                            overflow: 'hidden',
                            'text-overflow': 'ellipsis',
                          }}
                        >
                          <RichText
                            content={task.title}
                            tagMentions={parseTagMentions(task.title)}
                            onMentionClick={handleMentionClick}
                            onTagClick={handleTagClick}
                            showIcons={true}
                          />
                        </div>
                      </div>
                      <div
                        style={{
                          display: 'flex',
                          'align-items': 'center',
                          gap: '4px',
                          'font-size': tempoDesign.typography.sizes.xs,
                          color: tempoDesign.colors.mutedForeground,
                        }}
                      >
                        <Clock size={12} />
                        {formatDuration(task.duration)}
                      </div>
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
                      <Show when={task.tags && task.tags.length > 0}>
                        <For each={task.tags}>
                          {(tag) => (
                            <TagChip tag={tag} onClick={() => handleTagClick(tag)} size="sm" />
                          )}
                        </For>
                      </Show>
                    </div>
                  )}
                </For>
              </div>
            </div>
          </Show>

          {/* Tag Mentions Section - Shows comments that reference this tag */}
          <div
            data-onboarding-id="tempo-tag-view-mentions"
            style={{
              padding: tempoDesign.spacing.lg,
              'border-bottom': `1px solid ${tempoDesign.colors.cardBorder}`,
            }}
          >
            <TagMentionsPanel tagName={props.tagName} defaultCollapsed={true} />
          </div>

          {/* Content */}
          <div
            data-onboarding-id="tempo-tag-view-entries"
            style={{ flex: 1, overflow: 'auto', padding: tempoDesign.spacing.lg }}
          >
            <Show
              when={!isLoading()}
              fallback={
                <div style={{ 'text-align': 'center', padding: tempoDesign.spacing.xl }}>
                  <p style={{ color: tempoDesign.colors.mutedForeground }}>Loading...</p>
                </div>
              }
            >
              <Switch>
                {/* Collection View - Grouped by Type with Grid/Graph toggle */}
                <Match when={tagType() === 'collection'}>
                  <div
                    style={{
                      display: 'flex',
                      'flex-direction': 'column',
                      gap: tempoDesign.spacing.md,
                      height: '100%',
                    }}
                  >
                    {/* View mode toggle buttons */}
                    <div
                      data-onboarding-id="tempo-collection-view-toggle"
                      style={{
                        display: 'flex',
                        gap: tempoDesign.spacing.sm,
                      }}
                    >
                      <button
                        onClick={() => setCollectionViewMode('grid')}
                        style={{
                          padding: `${tempoDesign.spacing.xs} ${tempoDesign.spacing.md}`,
                          background:
                            collectionViewMode() === 'grid'
                              ? tempoDesign.colors.primary
                              : tempoDesign.colors.secondary,
                          color:
                            collectionViewMode() === 'grid'
                              ? tempoDesign.colors.primaryForeground
                              : tempoDesign.colors.foreground,
                          border: 'none',
                          'border-radius': tempoDesign.radius.md,
                          cursor: 'pointer',
                          'font-size': tempoDesign.typography.sizes.sm,
                        }}
                      >
                        Grid
                      </button>
                      <button
                        onClick={() => setCollectionViewMode('graph')}
                        style={{
                          padding: `${tempoDesign.spacing.xs} ${tempoDesign.spacing.md}`,
                          background:
                            collectionViewMode() === 'graph'
                              ? tempoDesign.colors.primary
                              : tempoDesign.colors.secondary,
                          color:
                            collectionViewMode() === 'graph'
                              ? tempoDesign.colors.primaryForeground
                              : tempoDesign.colors.foreground,
                          border: 'none',
                          'border-radius': tempoDesign.radius.md,
                          cursor: 'pointer',
                          'font-size': tempoDesign.typography.sizes.sm,
                        }}
                      >
                        Graph
                      </button>
                    </div>

                    {/* Collection content - Grid or Graph view */}
                    <Show
                      when={collectionViewMode() === 'graph'}
                      fallback={
                        <div
                          style={{
                            display: 'flex',
                            'flex-direction': 'column',
                            gap: tempoDesign.spacing.xl,
                          }}
                        >
                          <For each={Array.from(entriesByType().entries())}>
                            {([entryType, typeEntries]) => {
                              const Icon = ENTRY_TYPE_ICONS[entryType];
                              const color = ENTRY_TYPE_COLORS[entryType];
                              const labelPlural = ENTRY_TYPE_LABELS_PLURAL[entryType];

                              return (
                                <div>
                                  <div
                                    style={{
                                      display: 'flex',
                                      'align-items': 'center',
                                      gap: tempoDesign.spacing.sm,
                                      'margin-bottom': tempoDesign.spacing.md,
                                    }}
                                  >
                                    <Icon size={16} color={color} weight="duotone" />
                                    <span
                                      style={{
                                        'font-size': tempoDesign.typography.sizes.sm,
                                        'font-weight': tempoDesign.typography.weights.semibold,
                                        color: tempoDesign.colors.foreground,
                                      }}
                                    >
                                      {labelPlural}
                                    </span>
                                    <span
                                      style={{
                                        'font-size': tempoDesign.typography.sizes.xs,
                                        color: tempoDesign.colors.mutedForeground,
                                      }}
                                    >
                                      ({typeEntries.length})
                                    </span>
                                  </div>
                                  <Grid autoFill="250px" gap="sm">
                                    <For each={typeEntries}>
                                      {(entry) => <EntryCard entry={entry} />}
                                    </For>
                                  </Grid>
                                </div>
                              );
                            }}
                          </For>
                        </div>
                      }
                    >
                      <CollectionGraphView
                        collectionTag={props.tagName}
                        entries={entries()}
                        relations={relations()}
                        onEntryClick={props.onEntryClick}
                      />
                    </Show>
                  </div>
                </Match>

                {/* Tag View - Simple List */}
                <Match when={tagType() === 'tag'}>
                  <Grid autoFill="280px" gap="md">
                    <For each={entries()}>{(entry) => <EntryCard entry={entry} />}</For>
                  </Grid>
                </Match>
              </Switch>

              {/* Empty state */}
              <Show when={entries().length === 0 && tasks().length === 0}>
                <div
                  style={{
                    'text-align': 'center',
                    padding: tempoDesign.spacing.xl,
                  }}
                >
                  <Tag size={48} color={tempoDesign.colors.mutedForeground} />
                  <p
                    style={{
                      margin: `${tempoDesign.spacing.md} 0 0`,
                      color: tempoDesign.colors.mutedForeground,
                    }}
                  >
                    No entries or tasks with this tag yet
                  </p>
                </div>
              </Show>
            </Show>
          </div>

          {/* Bulk Actions Bar - shown when items are selected */}
          <Show when={selectionMode() && selectedCount() > 0}>
            <BulkActionsBar
              selectedCount={selectedCount()}
              totalCount={entries().length}
              onSelectAll={selectAll}
              onClearSelection={toggleSelectionMode}
              onAddTags={openAddTagModal}
              onRemoveTags={openRemoveTagModal}
              onChangeStatus={openStatusModal}
              onLinkToEntry={openLinkModal}
            />
          </Show>

          {/* Bulk Tag Modal */}
          <BulkTagModal
            isOpen={showBulkTagModal()}
            mode={bulkTagMode()}
            selectedEntries={selectedEntries()}
            onClose={() => setShowBulkTagModal(false)}
            onComplete={handleBulkTagComplete}
          />

          {/* Bulk Status Modal */}
          <BulkStatusModal
            isOpen={showBulkStatusModal()}
            selectedEntries={selectedEntries()}
            onClose={() => setShowBulkStatusModal(false)}
            onComplete={handleBulkStatusComplete}
          />

          {/* Bulk Link Modal */}
          <BulkLinkModal
            isOpen={showBulkLinkModal()}
            selectedEntries={selectedEntries()}
            onClose={() => setShowBulkLinkModal(false)}
            onComplete={handleBulkLinkComplete}
          />
        </div>
      }
    >
      <CompositionDashboard
        tagName={props.tagName}
        metadata={metadata()!}
        entries={entries()}
        tasks={tasks()}
        stages={stages()}
        positions={positions()}
        unpositioned={unpositioned()}
        tagStats={
          tagStats() || {
            tagName: props.tagName,
            entryCount: 0,
            taskCount: 0,
            completedTaskCount: 0,
            pendingTaskCount: 0,
            totalTaskMinutes: 0,
            lastActivity: null,
          }
        }
        onBack={props.onBack}
        onEntryClick={props.onEntryClick}
        onEditTag={props.onEditTag}
        onMoveToStage={handleMoveToStage}
        onTasksChange={loadData}
      />
    </Show>
  );
};
