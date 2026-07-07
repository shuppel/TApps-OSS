/**
 * Project Kanban Board
 *
 * Reusable Kanban board component for displaying project entries across stages.
 * Extracted from TagAggregatorView for use in ProjectDashboard.
 *
 * Features:
 * - Inbox column for unpositioned entries
 * - Stage columns with color headers
 * - Entry cards with quick "move to stage" actions
 * - Horizontal scrolling layout
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Component, Show, For, createMemo } from 'solid-js';
import { User, Buildings, CalendarBlank, MapPin, Cube } from 'phosphor-solid';
import { tempoDesign } from '../../theme/tempo-design';
import type {
  LedgerEntry,
  LedgerEntryType,
  ProjectStage,
  EntryProjectPosition,
} from '@shared/core';

// =============================================================================
// TYPES
// =============================================================================

export interface ProjectKanbanProps {
  entries: LedgerEntry[];
  stages: ProjectStage[];
  positions: Map<string, EntryProjectPosition[]>;
  unpositioned: LedgerEntry[];
  onEntryClick: (entryId: string) => void;
  onMoveToStage: (entryId: string, stageId: string) => Promise<void>;
}

// =============================================================================
// CONSTANTS
// =============================================================================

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

/**
 * Get entries for a specific stage, sorted by position order
 */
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

// =============================================================================
// ENTRY CARD COMPONENT
// =============================================================================

interface EntryCardProps {
  entry: LedgerEntry;
  compact?: boolean;
  onEntryClick: (entryId: string) => void;
}

const EntryCard: Component<EntryCardProps> = (cardProps) => {
  const Icon = ENTRY_TYPE_ICONS[cardProps.entry.type];
  const color = ENTRY_TYPE_COLORS[cardProps.entry.type];

  return (
    <button
      onClick={() => cardProps.onEntryClick(cardProps.entry.id)}
      style={{
        display: 'flex',
        'align-items': 'center',
        gap: tempoDesign.spacing.sm,
        width: '100%',
        padding: cardProps.compact ? tempoDesign.spacing.sm : tempoDesign.spacing.md,
        background: tempoDesign.colors.card,
        border: `1px solid ${tempoDesign.colors.cardBorder}`,
        'border-radius': tempoDesign.radius.md,
        cursor: 'pointer',
        'text-align': 'left',
        transition: `all ${tempoDesign.transitions.fast}`,
      }}
      onMouseEnter={(e) => {
        e.currentTarget.style.borderColor = color;
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.borderColor = tempoDesign.colors.cardBorder;
      }}
    >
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

// =============================================================================
// MAIN COMPONENT
// =============================================================================

export const ProjectKanban: Component<ProjectKanbanProps> = (props) => {
  // Memoize stage entries for performance
  const stageEntriesMap = createMemo(() => {
    const map = new Map<string, LedgerEntry[]>();
    for (const stage of props.stages) {
      map.set(stage.id, getStageEntries(stage.id, props.positions, props.entries));
    }
    return map;
  });

  return (
    <div
      style={{
        display: 'flex',
        gap: tempoDesign.spacing.lg,
        'overflow-x': 'auto',
        'padding-bottom': tempoDesign.spacing.lg,
        'min-height': '400px',
      }}
    >
      {/* Unassigned/Inbox column */}
      <Show when={props.unpositioned.length > 0}>
        <div
          style={{
            'min-width': '280px',
            'max-width': '320px',
            'flex-shrink': 0,
            display: 'flex',
            'flex-direction': 'column',
            gap: tempoDesign.spacing.sm,
          }}
        >
          <div
            style={{
              display: 'flex',
              'align-items': 'center',
              'justify-content': 'space-between',
              padding: tempoDesign.spacing.sm,
            }}
          >
            <span
              style={{
                'font-size': tempoDesign.typography.sizes.sm,
                'font-weight': tempoDesign.typography.weights.semibold,
                color: tempoDesign.colors.mutedForeground,
              }}
            >
              Inbox
            </span>
            <span
              style={{
                'font-size': tempoDesign.typography.sizes.xs,
                color: tempoDesign.colors.mutedForeground,
              }}
            >
              {props.unpositioned.length}
            </span>
          </div>
          <div
            style={{
              flex: 1,
              padding: tempoDesign.spacing.sm,
              background: tempoDesign.colors.secondary,
              'border-radius': tempoDesign.radius.lg,
              display: 'flex',
              'flex-direction': 'column',
              gap: tempoDesign.spacing.sm,
            }}
          >
            <For each={props.unpositioned}>
              {(entry) => (
                <div>
                  <EntryCard entry={entry} compact onEntryClick={props.onEntryClick} />
                  <Show when={props.stages.length > 0}>
                    <div
                      style={{
                        display: 'flex',
                        gap: tempoDesign.spacing.xs,
                        'margin-top': tempoDesign.spacing.xs,
                        'padding-left': tempoDesign.spacing.sm,
                        'flex-wrap': 'wrap',
                      }}
                    >
                      <For each={props.stages}>
                        {(stage) => (
                          <button
                            onClick={() => props.onMoveToStage(entry.id, stage.id)}
                            style={{
                              padding: `2px ${tempoDesign.spacing.sm}`,
                              background: `${stage.color || '#6B7280'}20`,
                              border: 'none',
                              'border-radius': tempoDesign.radius.sm,
                              'font-size': tempoDesign.typography.sizes.xs,
                              color: stage.color || '#6B7280',
                              cursor: 'pointer',
                            }}
                          >
                            {stage.name}
                          </button>
                        )}
                      </For>
                    </div>
                  </Show>
                </div>
              )}
            </For>
          </div>
        </div>
      </Show>

      {/* Stage columns */}
      <For each={props.stages}>
        {(stage) => {
          const stageEntries = () => stageEntriesMap().get(stage.id) || [];
          return (
            <div
              style={{
                'min-width': '280px',
                'max-width': '320px',
                'flex-shrink': 0,
                display: 'flex',
                'flex-direction': 'column',
                gap: tempoDesign.spacing.sm,
              }}
            >
              {/* Stage header */}
              <div
                style={{
                  display: 'flex',
                  'align-items': 'center',
                  'justify-content': 'space-between',
                  padding: tempoDesign.spacing.sm,
                  'border-left': `3px solid ${stage.color || '#6B7280'}`,
                }}
              >
                <span
                  style={{
                    'font-size': tempoDesign.typography.sizes.sm,
                    'font-weight': tempoDesign.typography.weights.semibold,
                    color: tempoDesign.colors.foreground,
                  }}
                >
                  {stage.name}
                </span>
                <span
                  style={{
                    'font-size': tempoDesign.typography.sizes.xs,
                    color: tempoDesign.colors.mutedForeground,
                  }}
                >
                  {stageEntries().length}
                </span>
              </div>

              {/* Stage entries */}
              <div
                style={{
                  flex: 1,
                  padding: tempoDesign.spacing.sm,
                  background: tempoDesign.colors.secondary,
                  'border-radius': tempoDesign.radius.lg,
                  display: 'flex',
                  'flex-direction': 'column',
                  gap: tempoDesign.spacing.sm,
                  'min-height': '100px',
                }}
              >
                <For each={stageEntries()}>
                  {(entry) => <EntryCard entry={entry} compact onEntryClick={props.onEntryClick} />}
                </For>
                <Show when={stageEntries().length === 0}>
                  <div
                    style={{
                      flex: 1,
                      display: 'flex',
                      'align-items': 'center',
                      'justify-content': 'center',
                      color: tempoDesign.colors.mutedForeground,
                      'font-size': tempoDesign.typography.sizes.xs,
                    }}
                  >
                    No entries
                  </div>
                </Show>
              </div>
            </div>
          );
        }}
      </For>
    </div>
  );
};

export default ProjectKanban;
