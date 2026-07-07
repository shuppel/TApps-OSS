/**
 * Ledger Linked Entries
 *
 * Displays entries linked to the current entry with relationship labels.
 * Supports bidirectional relationships with different labels per direction.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Component, For, Show, Switch, Match } from 'solid-js';
import { useNavigate } from '@tanstack/solid-router';
import {
  User,
  MapPin,
  Buildings,
  CalendarBlank,
  Cube,
  Plus,
  ArrowRight,
  ArrowsLeftRight,
  X,
} from 'phosphor-solid';
import { tempoDesign } from '../../theme/tempo-design';
import { Button } from '../../ui/button';
import { LedgerService } from '../services/ledger.service';
import { type LedgerEntry, type LedgerRelation } from '@shared/core';
import { logger } from '@shared/auth';

const log = logger.create('LedgerLinkedEntries');

export interface LinkedEntryData {
  entry: LedgerEntry;
  relation: LedgerRelation;
  labelFromCurrent: string;
  labelToCurrent: string | null;
}

export interface LedgerLinkedEntriesProps {
  currentEntryId: string;
  linkedEntries: LinkedEntryData[];
  onAddLink?: () => void;
  onLinkRemoved?: () => void;
}

// Entry type colors
const ENTRY_TYPE_COLORS = {
  person: '#3B82F6',
  organization: '#8B5CF6',
  event: '#EC4899',
  place: '#10B981',
  thing: '#F59E0B',
} as const;

const EntryIcon: Component<{ type: LedgerEntry['type']; size?: number }> = (props) => {
  const size = () => props.size || 18;
  const color = () => ENTRY_TYPE_COLORS[props.type];
  const iconProps = { size: size(), color: color(), weight: 'duotone' as const };

  return (
    <Switch fallback={<Cube {...iconProps} />}>
      <Match when={props.type === 'person'}>
        <User {...iconProps} />
      </Match>
      <Match when={props.type === 'organization'}>
        <Buildings {...iconProps} />
      </Match>
      <Match when={props.type === 'event'}>
        <CalendarBlank {...iconProps} />
      </Match>
      <Match when={props.type === 'place'}>
        <MapPin {...iconProps} />
      </Match>
      <Match when={props.type === 'thing'}>
        <Cube {...iconProps} />
      </Match>
    </Switch>
  );
};

export const LedgerLinkedEntries: Component<LedgerLinkedEntriesProps> = (props) => {
  const navigate = useNavigate();

  const handleRemoveLink = async (relationId: string) => {
    // eslint-disable-next-line no-alert
    if (!confirm('Remove this link?')) return;

    try {
      await LedgerService.deleteRelation(relationId);
      props.onLinkRemoved?.();
    } catch (error) {
      log.error('Failed to remove link', error);
    }
  };

  const handleEntryClick = (entryId: string) => {
    navigate({ to: `/tempo/ledger/${entryId}` });
  };

  return (
    <div
      style={{
        display: 'flex',
        'flex-direction': 'column',
        gap: tempoDesign.spacing.md,
      }}
    >
      {/* Header */}
      <div
        style={{
          display: 'flex',
          'align-items': 'center',
          'justify-content': 'space-between',
        }}
      >
        <h3
          style={{
            margin: 0,
            'font-size': tempoDesign.typography.sizes.sm,
            'font-weight': tempoDesign.typography.weights.semibold,
            color: tempoDesign.colors.mutedForeground,
            'text-transform': 'uppercase',
            'letter-spacing': '0.05em',
          }}
        >
          Linked Entries ({props.linkedEntries.length})
        </h3>
        <Button variant="ghost" size="sm" onClick={props.onAddLink}>
          <Plus size={14} />
          Add
        </Button>
      </div>

      {/* Empty State */}
      <Show when={props.linkedEntries.length === 0}>
        <div
          style={{
            padding: tempoDesign.spacing.lg,
            'text-align': 'center',
            background: tempoDesign.colors.secondary,
            'border-radius': tempoDesign.radius.lg,
          }}
        >
          <p
            style={{
              margin: 0,
              'font-size': tempoDesign.typography.sizes.sm,
              color: tempoDesign.colors.mutedForeground,
            }}
          >
            No linked entries yet
          </p>
        </div>
      </Show>

      {/* Linked Entries List */}
      <Show when={props.linkedEntries.length > 0}>
        <div
          style={{
            display: 'flex',
            'flex-direction': 'column',
            gap: tempoDesign.spacing.sm,
          }}
        >
          <For each={props.linkedEntries}>
            {(item) => (
              <div
                style={{
                  display: 'flex',
                  'align-items': 'center',
                  gap: tempoDesign.spacing.md,
                  padding: tempoDesign.spacing.md,
                  background: tempoDesign.colors.secondary,
                  'border-radius': tempoDesign.radius.md,
                }}
              >
                {/* Entry Info - Clickable */}
                <button
                  onClick={() => handleEntryClick(item.entry.id)}
                  style={{
                    flex: 1,
                    display: 'flex',
                    'align-items': 'center',
                    gap: tempoDesign.spacing.md,
                    background: 'transparent',
                    border: 'none',
                    cursor: 'pointer',
                    'text-align': 'left',
                    padding: 0,
                    'min-width': 0,
                  }}
                >
                  {/* Icon */}
                  <div
                    style={{
                      width: '32px',
                      height: '32px',
                      display: 'flex',
                      'align-items': 'center',
                      'justify-content': 'center',
                      background: `${ENTRY_TYPE_COLORS[item.entry.type]}15`,
                      'border-radius': tempoDesign.radius.md,
                      'flex-shrink': 0,
                    }}
                  >
                    <EntryIcon type={item.entry.type} size={16} />
                  </div>

                  {/* Name & Relationship */}
                  <div style={{ flex: 1, 'min-width': 0 }}>
                    <p
                      style={{
                        margin: 0,
                        'font-size': tempoDesign.typography.sizes.sm,
                        'font-weight': tempoDesign.typography.weights.medium,
                        color: tempoDesign.colors.foreground,
                        overflow: 'hidden',
                        'text-overflow': 'ellipsis',
                        'white-space': 'nowrap',
                      }}
                    >
                      {item.entry.name}
                    </p>
                    <div
                      style={{
                        display: 'flex',
                        'align-items': 'center',
                        gap: tempoDesign.spacing.xs,
                        'margin-top': '2px',
                      }}
                    >
                      <span
                        style={{
                          'font-size': tempoDesign.typography.sizes.xs,
                          color: tempoDesign.colors.primary,
                          'font-weight': tempoDesign.typography.weights.medium,
                        }}
                      >
                        {item.labelFromCurrent}
                      </span>
                      <Show when={item.relation.bidirectional}>
                        <ArrowsLeftRight size={10} color={tempoDesign.colors.mutedForeground} />
                        <span
                          style={{
                            'font-size': tempoDesign.typography.sizes.xs,
                            color: tempoDesign.colors.mutedForeground,
                          }}
                        >
                          {item.labelToCurrent || item.labelFromCurrent}
                        </span>
                      </Show>
                      <Show when={!item.relation.bidirectional}>
                        <ArrowRight size={10} color={tempoDesign.colors.mutedForeground} />
                      </Show>
                    </div>
                  </div>
                </button>

                {/* Remove Button */}
                <button
                  onClick={() => handleRemoveLink(item.relation.id)}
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
                    'flex-shrink': 0,
                    transition: `color ${tempoDesign.transitions.fast}`,
                  }}
                  title="Remove link"
                >
                  <X size={14} />
                </button>
              </div>
            )}
          </For>
        </div>
      </Show>
    </div>
  );
};
