/**
 * Entity Pipeline Kanban
 *
 * Horizontal Kanban board for moving LedgerEntries through project stages.
 * Features:
 * - Drag-and-drop between columns
 * - Compact view with expand (shows first N entries + "show more")
 * - Click entry to view details
 * - Visual stage indicators with counts
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Component, Show, For, createSignal, createMemo, createEffect } from 'solid-js';
import {
  User,
  Buildings,
  CalendarBlank,
  MapPin,
  Cube,
  CaretDown,
  CaretUp,
  CaretRight,
  DotsSixVertical,
  Funnel,
} from 'phosphor-solid';
import { tempoDesign } from '../../theme/tempo-design';
import type {
  LedgerEntry,
  LedgerEntryType,
  ProjectStage,
  EntryProjectPosition,
  StageType,
} from '@shared/core';
import { logger } from '@shared/auth';

const log = logger.create('EntityPipelineKanban');

// =============================================================================
// TYPES
// =============================================================================

export interface EntityPipelineKanbanProps {
  entries: LedgerEntry[];
  stages: ProjectStage[];
  positions: Map<string, EntryProjectPosition[]>;
  unpositioned: LedgerEntry[];
  onEntryClick: (entryId: string) => void;
  onMoveToStage: (entryId: string, stageId: string) => Promise<void>;
  /** Max entries to show per column before "show more" */
  compactLimit?: number;
  /** Whether the offramp accordion is expanded (controlled externally for persistence) */
  offrampExpanded?: boolean;
  /** Callback when offramp accordion is toggled */
  onOfframpExpandedChange?: (expanded: boolean) => void;
}

// =============================================================================
// CONSTANTS
// =============================================================================

const DEFAULT_COMPACT_LIMIT = 4;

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

// =============================================================================
// HELPERS
// =============================================================================

function getStageEntries(
  stageId: string,
  positions: Map<string, EntryProjectPosition[]>,
  entries: LedgerEntry[]
): LedgerEntry[] {
  const stagePositions = positions.get(stageId) || [];
  const entryMap = new Map(entries.map((e) => [e.id, e]));
  return stagePositions
    .sort((a, b) => a.order - b.order)
    .map((p) => entryMap.get(p.entryId))
    .filter((e): e is LedgerEntry => e !== undefined);
}

/**
 * Get effective stage type (defaults to 'active' if not specified)
 */
function getStageType(stage: ProjectStage): StageType {
  return stage.stageType ?? 'active';
}

/**
 * Check if a stage is an offramp
 */
function isOfframpStage(stage: ProjectStage): boolean {
  return getStageType(stage) === 'offramp';
}

/**
 * Filter stages to get active/terminal stages (visible in main pipeline)
 */
function getPipelineStages(stages: ProjectStage[]): ProjectStage[] {
  return stages.filter((s) => !isOfframpStage(s));
}

/**
 * Filter stages to get offramp stages
 */
function getOfframpStages(stages: ProjectStage[]): ProjectStage[] {
  return stages.filter(isOfframpStage);
}

// =============================================================================
// COMPACT ENTRY CARD
// =============================================================================

interface CompactEntryCardProps {
  entry: LedgerEntry;
  onEntryClick: (entryId: string) => void;
  isDragging?: boolean;
}

const CompactEntryCard: Component<CompactEntryCardProps> = (props) => {
  const Icon = () => ENTRY_TYPE_ICONS[props.entry.type];
  const color = () => ENTRY_TYPE_COLORS[props.entry.type];

  const handleDragStart = (e: DragEvent) => {
    if (e.dataTransfer) {
      e.dataTransfer.effectAllowed = 'move';
      e.dataTransfer.setData('text/plain', props.entry.id);
      log.debug('Drag started', { entryId: props.entry.id });
    }
  };

  return (
    <div
      draggable={true}
      onDragStart={handleDragStart}
      onClick={() => props.onEntryClick(props.entry.id)}
      style={{
        display: 'flex',
        'align-items': 'center',
        gap: tempoDesign.spacing.sm,
        padding: `${tempoDesign.spacing.sm} ${tempoDesign.spacing.md}`,
        background: props.isDragging ? tempoDesign.colors.secondary : tempoDesign.colors.card,
        border: `1px solid ${props.isDragging ? tempoDesign.colors.primary : tempoDesign.colors.cardBorder}`,
        'border-radius': tempoDesign.radius.md,
        cursor: 'grab',
        'user-select': 'none',
        transition: `all ${tempoDesign.transitions.fast}`,
        opacity: props.isDragging ? 0.5 : 1,
      }}
      onMouseEnter={(e) => {
        if (!props.isDragging) {
          e.currentTarget.style.borderColor = color();
        }
      }}
      onMouseLeave={(e) => {
        if (!props.isDragging) {
          e.currentTarget.style.borderColor = tempoDesign.colors.cardBorder;
        }
      }}
    >
      {/* Drag handle */}
      <div style={{ color: tempoDesign.colors.mutedForeground, 'flex-shrink': 0 }}>
        <DotsSixVertical size={14} />
      </div>

      {/* Type icon */}
      <div
        style={{
          width: '24px',
          height: '24px',
          display: 'flex',
          'align-items': 'center',
          'justify-content': 'center',
          background: `${color()}20`,
          'border-radius': tempoDesign.radius.sm,
          'flex-shrink': 0,
        }}
      >
        {(() => {
          const IconComponent = Icon();
          return <IconComponent size={12} color={color()} weight="duotone" />;
        })()}
      </div>

      {/* Name */}
      <span
        style={{
          flex: 1,
          'font-size': tempoDesign.typography.sizes.sm,
          color: tempoDesign.colors.foreground,
          'white-space': 'nowrap',
          overflow: 'hidden',
          'text-overflow': 'ellipsis',
        }}
      >
        {props.entry.name}
      </span>
    </div>
  );
};

// =============================================================================
// KANBAN COLUMN
// =============================================================================

interface KanbanColumnProps {
  stageId: string | null; // null = inbox
  title: string;
  count: number;
  color: string;
  entries: LedgerEntry[];
  compactLimit: number;
  onEntryClick: (entryId: string) => void;
  onMoveToStage: (entryId: string, stageId: string) => Promise<void>;
  draggingEntryId: string | null;
  setDraggingEntryId: (id: string | null) => void;
}

const KanbanColumn: Component<KanbanColumnProps> = (props) => {
  const [isExpanded, setIsExpanded] = createSignal(false);
  const [isDragOver, setIsDragOver] = createSignal(false);

  const isInbox = () => props.stageId === null;

  const visibleEntries = createMemo(() => {
    if (isExpanded() || props.entries.length <= props.compactLimit) {
      return props.entries;
    }
    return props.entries.slice(0, props.compactLimit);
  });

  const hiddenCount = createMemo(() => {
    if (isExpanded()) return 0;
    return Math.max(0, props.entries.length - props.compactLimit);
  });

  const handleDragOver = (e: DragEvent) => {
    e.preventDefault();
    if (e.dataTransfer) {
      e.dataTransfer.dropEffect = 'move';
    }
    setIsDragOver(true);
  };

  const handleDragLeave = (e: DragEvent) => {
    // Only set false if we're actually leaving the column (not entering a child)
    const currentTarget = e.currentTarget as HTMLElement | null;
    const relatedTarget = e.relatedTarget as HTMLElement | null;
    if (currentTarget && !currentTarget.contains(relatedTarget)) {
      setIsDragOver(false);
    }
  };

  const handleDrop = async (e: DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);

    const entryId = e.dataTransfer?.getData('text/plain');
    if (!entryId) {
      log.warn('Drop without entry ID');
      return;
    }

    // Can't drop in inbox (no stage ID) - need to handle "unposition" separately
    if (isInbox()) {
      log.info('Cannot drop in inbox - entries must be moved to a stage');
      return;
    }

    log.info('Moving entry to stage', { entryId, stageId: props.stageId });
    await props.onMoveToStage(entryId, props.stageId!);
    props.setDraggingEntryId(null);
  };

  return (
    <div
      style={{
        'min-width': '220px',
        'max-width': '280px',
        'flex-shrink': 0,
        display: 'flex',
        'flex-direction': 'column',
        gap: tempoDesign.spacing.sm,
      }}
    >
      {/* Column header */}
      <div
        style={{
          display: 'flex',
          'align-items': 'center',
          'justify-content': 'space-between',
          padding: `${tempoDesign.spacing.sm} ${tempoDesign.spacing.md}`,
          background: `${props.color}15`,
          'border-radius': tempoDesign.radius.md,
          'border-left': `3px solid ${props.color}`,
        }}
      >
        <span
          style={{
            'font-size': tempoDesign.typography.sizes.sm,
            'font-weight': tempoDesign.typography.weights.semibold,
            color: tempoDesign.colors.foreground,
          }}
        >
          {props.title}
        </span>
        <span
          style={{
            'font-size': tempoDesign.typography.sizes.xs,
            'font-weight': tempoDesign.typography.weights.medium,
            color: props.color,
            background: `${props.color}20`,
            padding: `2px ${tempoDesign.spacing.sm}`,
            'border-radius': tempoDesign.radius.full,
          }}
        >
          {props.count}
        </span>
      </div>

      {/* Column content (drop zone) */}
      <div
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        style={{
          flex: 1,
          'min-height': '120px',
          padding: tempoDesign.spacing.sm,
          background: isDragOver() ? `${props.color}10` : tempoDesign.colors.secondary,
          border: isDragOver() ? `2px dashed ${props.color}` : `2px dashed transparent`,
          'border-radius': tempoDesign.radius.lg,
          display: 'flex',
          'flex-direction': 'column',
          gap: tempoDesign.spacing.xs,
          transition: `all ${tempoDesign.transitions.fast}`,
        }}
      >
        <For each={visibleEntries()}>
          {(entry) => (
            <CompactEntryCard
              entry={entry}
              onEntryClick={props.onEntryClick}
              isDragging={props.draggingEntryId === entry.id}
            />
          )}
        </For>

        {/* Show more / show less button */}
        <Show when={props.entries.length > props.compactLimit}>
          <button
            onClick={() => setIsExpanded(!isExpanded())}
            style={{
              display: 'flex',
              'align-items': 'center',
              'justify-content': 'center',
              gap: tempoDesign.spacing.xs,
              padding: tempoDesign.spacing.sm,
              background: 'transparent',
              border: `1px dashed ${tempoDesign.colors.cardBorder}`,
              'border-radius': tempoDesign.radius.md,
              color: tempoDesign.colors.mutedForeground,
              'font-size': tempoDesign.typography.sizes.xs,
              cursor: 'pointer',
              transition: `all ${tempoDesign.transitions.fast}`,
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.borderColor = props.color;
              e.currentTarget.style.color = props.color;
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.borderColor = tempoDesign.colors.cardBorder;
              e.currentTarget.style.color = tempoDesign.colors.mutedForeground;
            }}
          >
            <Show
              when={isExpanded()}
              fallback={
                <>
                  <CaretDown size={12} />
                  Show {hiddenCount()} more
                </>
              }
            >
              <CaretUp size={12} />
              Show less
            </Show>
          </button>
        </Show>

        {/* Empty state */}
        <Show when={props.entries.length === 0}>
          <div
            style={{
              flex: 1,
              display: 'flex',
              'align-items': 'center',
              'justify-content': 'center',
              color: tempoDesign.colors.mutedForeground,
              'font-size': tempoDesign.typography.sizes.xs,
              'font-style': 'italic',
            }}
          >
            {isDragOver() ? 'Drop here' : 'No entries'}
          </div>
        </Show>
      </div>
    </div>
  );
};

// =============================================================================
// OFFRAMP COLUMN (Styled variant with muted appearance)
// =============================================================================

interface OfframpColumnProps {
  stageId: string;
  title: string;
  count: number;
  color: string;
  entries: LedgerEntry[];
  compactLimit: number;
  onEntryClick: (entryId: string) => void;
  onMoveToStage: (entryId: string, stageId: string) => Promise<void>;
  draggingEntryId: string | null;
  setDraggingEntryId: (id: string | null) => void;
}

const OfframpColumn: Component<OfframpColumnProps> = (props) => {
  const [isExpanded, setIsExpanded] = createSignal(false);
  const [isDragOver, setIsDragOver] = createSignal(false);

  const visibleEntries = createMemo(() => {
    if (isExpanded() || props.entries.length <= props.compactLimit) {
      return props.entries;
    }
    return props.entries.slice(0, props.compactLimit);
  });

  const hiddenCount = createMemo(() => {
    if (isExpanded()) return 0;
    return Math.max(0, props.entries.length - props.compactLimit);
  });

  const handleDragOver = (e: DragEvent) => {
    e.preventDefault();
    if (e.dataTransfer) {
      e.dataTransfer.dropEffect = 'move';
    }
    setIsDragOver(true);
  };

  const handleDragLeave = (e: DragEvent) => {
    const currentTarget = e.currentTarget as HTMLElement | null;
    const relatedTarget = e.relatedTarget as HTMLElement | null;
    if (currentTarget && !currentTarget.contains(relatedTarget)) {
      setIsDragOver(false);
    }
  };

  const handleDrop = async (e: DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);

    const entryId = e.dataTransfer?.getData('text/plain');
    if (!entryId) {
      log.warn('Drop without entry ID');
      return;
    }

    log.info('Moving entry to offramp', { entryId, stageId: props.stageId });
    await props.onMoveToStage(entryId, props.stageId);
    props.setDraggingEntryId(null);
  };

  return (
    <div
      style={{
        'min-width': '180px',
        'max-width': '220px',
        'flex-shrink': 0,
        display: 'flex',
        'flex-direction': 'column',
        gap: tempoDesign.spacing.xs,
        opacity: 0.85, // Slightly muted appearance
      }}
    >
      {/* Column header - grey tinted */}
      <div
        style={{
          display: 'flex',
          'align-items': 'center',
          'justify-content': 'space-between',
          padding: `${tempoDesign.spacing.xs} ${tempoDesign.spacing.sm}`,
          background: `${props.color}10`,
          'border-radius': tempoDesign.radius.sm,
          'border-left': `2px solid ${props.color}`,
        }}
      >
        <span
          style={{
            'font-size': tempoDesign.typography.sizes.xs,
            'font-weight': tempoDesign.typography.weights.medium,
            color: tempoDesign.colors.mutedForeground,
          }}
        >
          {props.title}
        </span>
        <span
          style={{
            'font-size': tempoDesign.typography.sizes.xs,
            color: props.color,
            background: `${props.color}15`,
            padding: `1px ${tempoDesign.spacing.xs}`,
            'border-radius': tempoDesign.radius.full,
          }}
        >
          {props.count}
        </span>
      </div>

      {/* Column content (drop zone) - muted background */}
      <div
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        style={{
          flex: 1,
          'min-height': '80px',
          padding: tempoDesign.spacing.xs,
          background: isDragOver() ? `${props.color}10` : 'rgba(107, 114, 128, 0.08)',
          border: isDragOver() ? `2px dashed ${props.color}` : `2px dashed transparent`,
          'border-radius': tempoDesign.radius.md,
          display: 'flex',
          'flex-direction': 'column',
          gap: tempoDesign.spacing.xs,
          transition: `all ${tempoDesign.transitions.fast}`,
        }}
      >
        <For each={visibleEntries()}>
          {(entry) => (
            <CompactEntryCard
              entry={entry}
              onEntryClick={props.onEntryClick}
              isDragging={props.draggingEntryId === entry.id}
            />
          )}
        </For>

        {/* Show more button */}
        <Show when={props.entries.length > props.compactLimit}>
          <button
            onClick={() => setIsExpanded(!isExpanded())}
            style={{
              display: 'flex',
              'align-items': 'center',
              'justify-content': 'center',
              gap: tempoDesign.spacing.xs,
              padding: tempoDesign.spacing.xs,
              background: 'transparent',
              border: 'none',
              color: tempoDesign.colors.mutedForeground,
              'font-size': '10px',
              cursor: 'pointer',
            }}
          >
            <Show when={isExpanded()} fallback={<>+{hiddenCount()} more</>}>
              Show less
            </Show>
          </button>
        </Show>

        {/* Empty state */}
        <Show when={props.entries.length === 0}>
          <div
            style={{
              flex: 1,
              display: 'flex',
              'align-items': 'center',
              'justify-content': 'center',
              color: tempoDesign.colors.mutedForeground,
              'font-size': '10px',
              'font-style': 'italic',
            }}
          >
            {isDragOver() ? 'Drop here' : 'Empty'}
          </div>
        </Show>
      </div>
    </div>
  );
};

// =============================================================================
// OFFRAMP ACCORDION
// =============================================================================

interface OfframpAccordionProps {
  stages: ProjectStage[];
  stageEntriesMap: Map<string, LedgerEntry[]>;
  expanded: boolean;
  onToggle: () => void;
  compactLimit: number;
  onEntryClick: (entryId: string) => void;
  onMoveToStage: (entryId: string, stageId: string) => Promise<void>;
  draggingEntryId: string | null;
  setDraggingEntryId: (id: string | null) => void;
}

const OfframpAccordion: Component<OfframpAccordionProps> = (props) => {
  // Calculate total items in offramps
  const totalOfframpedItems = createMemo(() => {
    let count = 0;
    for (const stage of props.stages) {
      const entries = props.stageEntriesMap.get(stage.id) || [];
      count += entries.length;
    }
    return count;
  });

  return (
    <div
      style={{
        'margin-top': tempoDesign.spacing.md,
        border: `1px solid ${tempoDesign.colors.border}`,
        'border-radius': tempoDesign.radius.lg,
        overflow: 'hidden',
      }}
    >
      {/* Accordion Header */}
      <button
        onClick={() => props.onToggle()}
        style={{
          width: '100%',
          display: 'flex',
          'align-items': 'center',
          gap: tempoDesign.spacing.sm,
          padding: `${tempoDesign.spacing.sm} ${tempoDesign.spacing.md}`,
          background: 'rgba(107, 114, 128, 0.1)',
          border: 'none',
          cursor: 'pointer',
          'text-align': 'left',
          transition: `background ${tempoDesign.transitions.fast}`,
        }}
        onMouseEnter={(e) => {
          e.currentTarget.style.background = 'rgba(107, 114, 128, 0.15)';
        }}
        onMouseLeave={(e) => {
          e.currentTarget.style.background = 'rgba(107, 114, 128, 0.1)';
        }}
      >
        {/* Chevron */}
        <div
          style={{
            color: tempoDesign.colors.mutedForeground,
            transition: `transform ${tempoDesign.transitions.fast}`,
            transform: props.expanded ? 'rotate(90deg)' : 'rotate(0deg)',
          }}
        >
          <CaretRight size={14} />
        </div>

        {/* Icon */}
        <Funnel size={14} color="#6B7280" weight="duotone" />

        {/* Label */}
        <span
          style={{
            flex: 1,
            'font-size': tempoDesign.typography.sizes.sm,
            'font-weight': tempoDesign.typography.weights.medium,
            color: tempoDesign.colors.mutedForeground,
          }}
        >
          Offramps
        </span>

        {/* Count Badge */}
        <span
          style={{
            'font-size': tempoDesign.typography.sizes.xs,
            color: '#6B7280',
            background: 'rgba(107, 114, 128, 0.15)',
            padding: `2px ${tempoDesign.spacing.sm}`,
            'border-radius': tempoDesign.radius.full,
          }}
        >
          {totalOfframpedItems()} {totalOfframpedItems() === 1 ? 'item' : 'items'}
        </span>
      </button>

      {/* Accordion Content */}
      <Show when={props.expanded}>
        <div
          style={{
            display: 'flex',
            gap: tempoDesign.spacing.sm,
            padding: tempoDesign.spacing.md,
            'overflow-x': 'auto',
            '-webkit-overflow-scrolling': 'touch',
            background: 'rgba(107, 114, 128, 0.05)',
          }}
        >
          <For each={props.stages}>
            {(stage) => {
              const stageEntries = () => props.stageEntriesMap.get(stage.id) || [];
              return (
                <OfframpColumn
                  stageId={stage.id}
                  title={stage.name}
                  count={stageEntries().length}
                  color={stage.color || '#6B7280'}
                  entries={stageEntries()}
                  compactLimit={props.compactLimit}
                  onEntryClick={props.onEntryClick}
                  onMoveToStage={props.onMoveToStage}
                  draggingEntryId={props.draggingEntryId}
                  setDraggingEntryId={props.setDraggingEntryId}
                />
              );
            }}
          </For>

          {/* Empty state if no offramp stages defined */}
          <Show when={props.stages.length === 0}>
            <div
              style={{
                flex: 1,
                display: 'flex',
                'align-items': 'center',
                'justify-content': 'center',
                'min-height': '80px',
                color: tempoDesign.colors.mutedForeground,
                'font-size': tempoDesign.typography.sizes.xs,
                'font-style': 'italic',
              }}
            >
              No offramp lanes configured. Add them in project settings.
            </div>
          </Show>
        </div>
      </Show>
    </div>
  );
};

// =============================================================================
// MAIN COMPONENT
// =============================================================================

export const EntityPipelineKanban: Component<EntityPipelineKanbanProps> = (props) => {
  const [draggingEntryId, setDraggingEntryId] = createSignal<string | null>(null);
  const [localOfframpExpanded, setLocalOfframpExpanded] = createSignal(false);
  const compactLimit = () => props.compactLimit ?? DEFAULT_COMPACT_LIMIT;

  // Sync with external expanded state if provided
  createEffect(() => {
    if (props.offrampExpanded !== undefined) {
      setLocalOfframpExpanded(props.offrampExpanded);
    }
  });

  // Split stages by type
  const pipelineStages = createMemo(() => getPipelineStages(props.stages));
  const offrampStagesList = createMemo(() => getOfframpStages(props.stages));

  // Memoize stage entries for all stages
  const stageEntriesMap = createMemo(() => {
    const map = new Map<string, LedgerEntry[]>();
    for (const stage of props.stages) {
      map.set(stage.id, getStageEntries(stage.id, props.positions, props.entries));
    }
    return map;
  });

  // Whether to show offramp section (has offramp stages)
  const hasOfframps = createMemo(() => offrampStagesList().length > 0);

  // Track dragging globally via drag events on document
  const handleGlobalDragEnd = () => {
    setDraggingEntryId(null);
  };

  const handleOfframpToggle = () => {
    const newValue = !localOfframpExpanded();
    setLocalOfframpExpanded(newValue);
    props.onOfframpExpandedChange?.(newValue);
  };

  return (
    <div onDragEnd={handleGlobalDragEnd}>
      {/* Main Pipeline */}
      <div
        style={{
          display: 'flex',
          gap: tempoDesign.spacing.md,
          'overflow-x': 'auto',
          'padding-bottom': tempoDesign.spacing.md,
          '-webkit-overflow-scrolling': 'touch',
        }}
      >
        {/* Inbox column (only if there are unpositioned entries OR no stages) */}
        <Show when={props.unpositioned.length > 0 || pipelineStages().length === 0}>
          <KanbanColumn
            stageId={null}
            title="Inbox"
            count={props.unpositioned.length}
            color={tempoDesign.colors.primary}
            entries={props.unpositioned}
            compactLimit={compactLimit()}
            onEntryClick={props.onEntryClick}
            onMoveToStage={props.onMoveToStage}
            draggingEntryId={draggingEntryId()}
            setDraggingEntryId={setDraggingEntryId}
          />
        </Show>

        {/* Pipeline stage columns (active + terminal only) */}
        <For each={pipelineStages()}>
          {(stage) => {
            const stageEntries = () => stageEntriesMap().get(stage.id) || [];
            return (
              <KanbanColumn
                stageId={stage.id}
                title={stage.name}
                count={stageEntries().length}
                color={stage.color || '#6B7280'}
                entries={stageEntries()}
                compactLimit={compactLimit()}
                onEntryClick={props.onEntryClick}
                onMoveToStage={props.onMoveToStage}
                draggingEntryId={draggingEntryId()}
                setDraggingEntryId={setDraggingEntryId}
              />
            );
          }}
        </For>

        {/* Empty state when no stages and no entries */}
        <Show when={pipelineStages().length === 0 && props.entries.length === 0}>
          <div
            style={{
              flex: 1,
              display: 'flex',
              'align-items': 'center',
              'justify-content': 'center',
              'min-height': '200px',
              background: tempoDesign.colors.secondary,
              'border-radius': tempoDesign.radius.lg,
              color: tempoDesign.colors.mutedForeground,
            }}
          >
            <div style={{ 'text-align': 'center' }}>
              <p style={{ margin: 0, 'font-size': tempoDesign.typography.sizes.sm }}>
                No pipeline stages configured
              </p>
              <p
                style={{
                  margin: `${tempoDesign.spacing.xs} 0 0`,
                  'font-size': tempoDesign.typography.sizes.xs,
                }}
              >
                Edit the project to add stages
              </p>
            </div>
          </div>
        </Show>
      </div>

      {/* Offramp Accordion (only show if there are offramp stages) */}
      <Show when={hasOfframps()}>
        <OfframpAccordion
          stages={offrampStagesList()}
          stageEntriesMap={stageEntriesMap()}
          expanded={localOfframpExpanded()}
          onToggle={handleOfframpToggle}
          compactLimit={compactLimit()}
          onEntryClick={props.onEntryClick}
          onMoveToStage={props.onMoveToStage}
          draggingEntryId={draggingEntryId()}
          setDraggingEntryId={setDraggingEntryId}
        />
      </Show>
    </div>
  );
};

export default EntityPipelineKanban;
