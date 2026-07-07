/**
 * Link Entry Modal
 *
 * Modal for creating relationships between ledger entries.
 * Supports preset and custom relationship types with bidirectional option.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Component, Show, For, createSignal, createEffect, createMemo } from 'solid-js';
import {
  X,
  MagnifyingGlass,
  Link as LinkIcon,
  User,
  MapPin,
  Wrench,
  Buildings,
  CalendarBlank,
  ArrowsLeftRight,
  ArrowRight,
} from 'phosphor-solid';
import { tempoDesign } from '../../theme/tempo-design';
import { Button } from '../../ui/button';
import { Select, type SelectOptionGroup } from '../../ui/select';
import { LedgerService } from '../services/ledger.service';
import {
  type LedgerEntry,
  type LedgerRelation,
  type LedgerEntryType,
  type RelationshipDefinition,
  getRelationshipsForTypePair,
  groupRelationshipsByCategory,
} from '@shared/core';
import { logger } from '@shared/auth';

const log = logger.create('LinkEntryModal');

export interface LinkEntryModalProps {
  isOpen: boolean;
  sourceEntryId: string;
  sourceEntryName: string;
  sourceEntryType: LedgerEntryType;
  onClose: () => void;
  onLinked: () => void;
}

const ENTRY_TYPE_COLORS = {
  person: '#3B82F6',
  organization: '#8B5CF6',
  event: '#EC4899',
  place: '#10B981',
  thing: '#F59E0B',
} as const;

const ENTRY_TYPE_ICONS = {
  person: User,
  organization: Buildings,
  event: CalendarBlank,
  place: MapPin,
  thing: Wrench,
} as const;

export const LinkEntryModal: Component<LinkEntryModalProps> = (props) => {
  const [allEntries, setAllEntries] = createSignal<LedgerEntry[]>([]);
  const [existingRelations, setExistingRelations] = createSignal<LedgerRelation[]>([]);
  const [searchQuery, setSearchQuery] = createSignal('');
  const [selectedEntry, setSelectedEntry] = createSignal<LedgerEntry | null>(null);
  const [selectedRelationship, setSelectedRelationship] =
    createSignal<RelationshipDefinition | null>(null);
  const [customLabel, setCustomLabel] = createSignal('');
  const [useCustom, setUseCustom] = createSignal(false);
  const [isBidirectional, setIsBidirectional] = createSignal(true);
  const [reverseLabel, setReverseLabel] = createSignal('');
  const [isSubmitting, setIsSubmitting] = createSignal(false);
  const [error, setError] = createSignal<string | null>(null);

  // Get available relationships based on source and target types
  const availableRelationships = createMemo(() => {
    const target = selectedEntry();
    if (!target) return [];
    return getRelationshipsForTypePair(props.sourceEntryType, target.type);
  });

  // Group relationships by category for display
  const groupedRelationships = createMemo(() => {
    return groupRelationshipsByCategory(availableRelationships());
  });

  // Convert grouped relationships to Select component format
  const relationshipSelectOptions = createMemo((): SelectOptionGroup[] => {
    const grouped = groupedRelationships();
    const groups: SelectOptionGroup[] = Object.entries(grouped).map(
      ([category, relationships]) => ({
        label: category.charAt(0).toUpperCase() + category.slice(1),
        options: relationships.map((rel) => ({
          value: rel.label,
          label: `${rel.label}${rel.symmetric ? ' (mutual)' : ` / ${rel.reverseLabel}`}`,
        })),
      })
    );
    // Add "Custom..." option at the end
    groups.push({
      label: 'Other',
      options: [{ value: 'custom', label: 'Custom...' }],
    });
    return groups;
  });

  // Reset relationship selection when target changes
  createEffect(() => {
    const relationships = availableRelationships();
    if (relationships.length > 0 && !useCustom()) {
      setSelectedRelationship(relationships[0]);
      setIsBidirectional(!relationships[0].symmetric);
      setReverseLabel(relationships[0].reverseLabel);
    } else {
      setSelectedRelationship(null);
    }
  });

  // Load data when modal opens
  createEffect(() => {
    if (props.isOpen) {
      loadData();
      resetState();
    }
  });

  const loadData = async () => {
    try {
      const [entries, relations] = await Promise.all([
        LedgerService.getAllEntries(),
        LedgerService.getRelationsForEntry(props.sourceEntryId),
      ]);
      setAllEntries(entries);
      setExistingRelations(relations);
    } catch (err) {
      log.error('Failed to load data', err);
      setError('Failed to load entries');
    }
  };

  const resetState = () => {
    setSearchQuery('');
    setSelectedEntry(null);
    setSelectedRelationship(null);
    setCustomLabel('');
    setUseCustom(false);
    setIsBidirectional(true);
    setReverseLabel('');
    setError(null);
  };

  // Get IDs of entries already linked to the source
  const linkedEntryIds = createMemo(() => {
    const relations = existingRelations();
    const ids = new Set<string>();
    for (const rel of relations) {
      if (rel.sourceId === props.sourceEntryId) {
        ids.add(rel.targetId);
      } else {
        ids.add(rel.sourceId);
      }
    }
    return ids;
  });

  // Filter entries based on search and exclusions
  const filteredEntries = createMemo(() => {
    const query = searchQuery().toLowerCase().trim();
    const linked = linkedEntryIds();

    return allEntries().filter((entry) => {
      // Exclude the source entry
      if (entry.id === props.sourceEntryId) return false;

      // Exclude already linked entries
      if (linked.has(entry.id)) return false;

      // Filter by search query
      if (query) {
        const nameMatch = entry.name.toLowerCase().includes(query);
        const descMatch = entry.description?.toLowerCase().includes(query);
        const tagMatch = entry.tags?.some((tag) => tag.toLowerCase().includes(query));
        return nameMatch || descMatch || tagMatch;
      }

      return true;
    });
  });

  const handleSubmit = async () => {
    const target = selectedEntry();
    if (!target) return;

    const relationship = selectedRelationship();
    const label = useCustom() ? customLabel().trim() : relationship?.label;
    if (!label) {
      setError('Relationship label is required');
      return;
    }

    // Determine reverse label and bidirectionality
    const computedReverseLabel = useCustom()
      ? reverseLabel().trim() || label
      : (relationship?.reverseLabel ?? label);

    setIsSubmitting(true);
    setError(null);

    try {
      await LedgerService.createRelation({
        sourceId: props.sourceEntryId,
        targetId: target.id,
        sourceToTargetLabel: label,
        targetToSourceLabel: isBidirectional() ? computedReverseLabel : undefined,
        bidirectional: isBidirectional(),
      });
      log.info(`Created relation: ${props.sourceEntryName} -> ${target.name} (${label})`);
      props.onLinked();
    } catch (err) {
      log.error('Failed to create relation', err);
      setError(err instanceof Error ? err.message : 'Failed to create relation');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      props.onClose();
    }
  };

  const canSubmit = createMemo(() => {
    if (!selectedEntry()) return false;
    if (useCustom() && !customLabel().trim()) return false;
    if (!useCustom() && !selectedRelationship()) return false;
    return true;
  });

  return (
    <Show when={props.isOpen}>
      {/* Backdrop */}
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
          aria-labelledby="link-entry-title"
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
              <LinkIcon size={20} color={tempoDesign.colors.primary} weight="duotone" />
              <h2
                id="link-entry-title"
                style={{
                  margin: 0,
                  'font-size': tempoDesign.typography.sizes.lg,
                  'font-weight': tempoDesign.typography.weights.semibold,
                  color: tempoDesign.colors.foreground,
                }}
              >
                Link Entry
              </h2>
            </div>
            <button
              onClick={() => props.onClose()}
              style={{
                display: 'flex',
                'align-items': 'center',
                'justify-content': 'center',
                width: '36px',
                height: '36px',
                background: 'transparent',
                border: 'none',
                'border-radius': tempoDesign.radius.md,
                cursor: 'pointer',
                color: tempoDesign.colors.mutedForeground,
                transition: `all ${tempoDesign.transitions.fast}`,
              }}
              aria-label="Close"
            >
              <X size={20} />
            </button>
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
            {/* Source Entry Info */}
            <div
              style={{
                padding: tempoDesign.spacing.md,
                background: tempoDesign.colors.secondary,
                'border-radius': tempoDesign.radius.md,
              }}
            >
              <span
                style={{
                  'font-size': tempoDesign.typography.sizes.xs,
                  color: tempoDesign.colors.mutedForeground,
                  'text-transform': 'uppercase',
                  'letter-spacing': '0.05em',
                }}
              >
                Linking from
              </span>
              <p
                style={{
                  margin: `${tempoDesign.spacing.xs} 0 0`,
                  'font-size': tempoDesign.typography.sizes.base,
                  'font-weight': tempoDesign.typography.weights.medium,
                  color: tempoDesign.colors.foreground,
                }}
              >
                {props.sourceEntryName}
              </p>
            </div>

            {/* Search Input */}
            <div>
              <label
                for="entry-search"
                style={{
                  display: 'block',
                  'margin-bottom': tempoDesign.spacing.sm,
                  'font-size': tempoDesign.typography.sizes.sm,
                  'font-weight': tempoDesign.typography.weights.medium,
                  color: tempoDesign.colors.foreground,
                }}
              >
                Search Entries
              </label>
              <div style={{ position: 'relative' }}>
                <MagnifyingGlass
                  size={18}
                  style={{
                    position: 'absolute',
                    left: '12px',
                    top: '50%',
                    transform: 'translateY(-50%)',
                    color: tempoDesign.colors.mutedForeground,
                  }}
                />
                <input
                  id="entry-search"
                  type="text"
                  value={searchQuery()}
                  onInput={(e) => setSearchQuery(e.currentTarget.value)}
                  placeholder="Search by name, description, or tags..."
                  style={{
                    width: '100%',
                    padding: `${tempoDesign.spacing.md} ${tempoDesign.spacing.md} ${tempoDesign.spacing.md} 40px`,
                    background: tempoDesign.colors.background,
                    border: `1px solid ${tempoDesign.colors.input}`,
                    'border-radius': tempoDesign.radius.md,
                    'font-size': tempoDesign.typography.sizes.sm,
                    'font-family': tempoDesign.typography.fontFamily,
                    color: tempoDesign.colors.foreground,
                    outline: 'none',
                  }}
                />
              </div>
            </div>

            {/* Entry List */}
            <div>
              <label
                style={{
                  display: 'block',
                  'margin-bottom': tempoDesign.spacing.sm,
                  'font-size': tempoDesign.typography.sizes.sm,
                  'font-weight': tempoDesign.typography.weights.medium,
                  color: tempoDesign.colors.foreground,
                }}
              >
                Select Entry to Link
              </label>
              <div
                style={{
                  'max-height': '200px',
                  'overflow-y': 'auto',
                  border: `1px solid ${tempoDesign.colors.border}`,
                  'border-radius': tempoDesign.radius.md,
                  background: tempoDesign.colors.background,
                }}
              >
                <Show
                  when={filteredEntries().length > 0}
                  fallback={
                    <div
                      style={{
                        padding: tempoDesign.spacing.xl,
                        'text-align': 'center',
                        color: tempoDesign.colors.mutedForeground,
                        'font-size': tempoDesign.typography.sizes.sm,
                      }}
                    >
                      {searchQuery() ? 'No matching entries found' : 'No available entries to link'}
                    </div>
                  }
                >
                  <For each={filteredEntries()}>
                    {(entry) => {
                      const Icon = ENTRY_TYPE_ICONS[entry.type];
                      const color = ENTRY_TYPE_COLORS[entry.type];
                      const isSelected = () => selectedEntry()?.id === entry.id;

                      return (
                        <button
                          onClick={() => setSelectedEntry(entry)}
                          style={{
                            display: 'flex',
                            'align-items': 'center',
                            gap: tempoDesign.spacing.md,
                            width: '100%',
                            padding: tempoDesign.spacing.md,
                            background: isSelected()
                              ? `${tempoDesign.colors.primary}15`
                              : 'transparent',
                            border: 'none',
                            'border-bottom': `1px solid ${tempoDesign.colors.border}`,
                            cursor: 'pointer',
                            'text-align': 'left',
                            transition: `background ${tempoDesign.transitions.fast}`,
                          }}
                          onMouseEnter={(e) => {
                            if (!isSelected()) {
                              e.currentTarget.style.background = tempoDesign.colors.secondary;
                            }
                          }}
                          onMouseLeave={(e) => {
                            if (!isSelected()) {
                              e.currentTarget.style.background = 'transparent';
                            }
                          }}
                        >
                          <div
                            style={{
                              display: 'flex',
                              'align-items': 'center',
                              'justify-content': 'center',
                              width: '32px',
                              height: '32px',
                              'border-radius': tempoDesign.radius.md,
                              background: `${color}15`,
                              'flex-shrink': 0,
                            }}
                          >
                            <Icon size={18} color={color} weight="duotone" />
                          </div>
                          <div style={{ flex: 1, 'min-width': 0 }}>
                            <p
                              style={{
                                margin: 0,
                                'font-size': tempoDesign.typography.sizes.sm,
                                'font-weight': tempoDesign.typography.weights.medium,
                                color: tempoDesign.colors.foreground,
                                'white-space': 'nowrap',
                                overflow: 'hidden',
                                'text-overflow': 'ellipsis',
                              }}
                            >
                              {entry.name}
                            </p>
                            <Show when={entry.description}>
                              <p
                                style={{
                                  margin: `${tempoDesign.spacing.xs} 0 0`,
                                  'font-size': tempoDesign.typography.sizes.xs,
                                  color: tempoDesign.colors.mutedForeground,
                                  'white-space': 'nowrap',
                                  overflow: 'hidden',
                                  'text-overflow': 'ellipsis',
                                }}
                              >
                                {entry.description}
                              </p>
                            </Show>
                          </div>
                          <Show when={isSelected()}>
                            <div
                              style={{
                                width: '8px',
                                height: '8px',
                                'border-radius': tempoDesign.radius.full,
                                background: tempoDesign.colors.primary,
                                'flex-shrink': 0,
                              }}
                            />
                          </Show>
                        </button>
                      );
                    }}
                  </For>
                </Show>
              </div>
            </div>

            {/* Selected Entry Display */}
            <Show when={selectedEntry()}>
              {(entry) => {
                const Icon = ENTRY_TYPE_ICONS[entry().type];
                const color = ENTRY_TYPE_COLORS[entry().type];

                return (
                  <div
                    style={{
                      padding: tempoDesign.spacing.md,
                      background: `${tempoDesign.colors.primary}10`,
                      border: `1px solid ${tempoDesign.colors.primary}30`,
                      'border-radius': tempoDesign.radius.md,
                      display: 'flex',
                      'align-items': 'center',
                      gap: tempoDesign.spacing.md,
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        'align-items': 'center',
                        'justify-content': 'center',
                        width: '36px',
                        height: '36px',
                        'border-radius': tempoDesign.radius.md,
                        background: `${color}20`,
                      }}
                    >
                      <Icon size={20} color={color} weight="duotone" />
                    </div>
                    <div style={{ flex: 1 }}>
                      <span
                        style={{
                          'font-size': tempoDesign.typography.sizes.xs,
                          color: tempoDesign.colors.mutedForeground,
                          'text-transform': 'uppercase',
                          'letter-spacing': '0.05em',
                        }}
                      >
                        Selected
                      </span>
                      <p
                        style={{
                          margin: `${tempoDesign.spacing.xs} 0 0`,
                          'font-size': tempoDesign.typography.sizes.base,
                          'font-weight': tempoDesign.typography.weights.medium,
                          color: tempoDesign.colors.foreground,
                        }}
                      >
                        {entry().name}
                      </p>
                    </div>
                    <button
                      onClick={() => setSelectedEntry(null)}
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
                      }}
                      aria-label="Clear selection"
                    >
                      <X size={16} />
                    </button>
                  </div>
                );
              }}
            </Show>

            {/* Relationship Type Selector */}
            <Show when={selectedEntry()}>
              <div>
                <label
                  style={{
                    display: 'block',
                    'margin-bottom': tempoDesign.spacing.sm,
                    'font-size': tempoDesign.typography.sizes.sm,
                    'font-weight': tempoDesign.typography.weights.medium,
                    color: tempoDesign.colors.foreground,
                  }}
                >
                  Relationship Type
                </label>
                <Select
                  value={useCustom() ? 'custom' : (selectedRelationship()?.label ?? '')}
                  onChange={(value) => {
                    if (value === 'custom') {
                      setUseCustom(true);
                      setSelectedRelationship(null);
                    } else {
                      setUseCustom(false);
                      const rel = availableRelationships().find((r) => r.label === value);
                      if (rel) {
                        setSelectedRelationship(rel);
                        setIsBidirectional(!rel.symmetric);
                        setReverseLabel(rel.reverseLabel);
                      }
                    }
                  }}
                  options={relationshipSelectOptions()}
                  aria-label="Relationship Type"
                />
                <Show when={selectedRelationship() && !useCustom()}>
                  <p
                    style={{
                      margin: `${tempoDesign.spacing.sm} 0 0`,
                      'font-size': tempoDesign.typography.sizes.xs,
                      color: tempoDesign.colors.mutedForeground,
                    }}
                  >
                    {selectedRelationship()?.symmetric
                      ? `Both entries will show "${selectedRelationship()?.label}"`
                      : `${props.sourceEntryName} "${selectedRelationship()?.label}" ${selectedEntry()?.name} / ${selectedEntry()?.name} "${selectedRelationship()?.reverseLabel}" ${props.sourceEntryName}`}
                  </p>
                </Show>
              </div>
            </Show>

            {/* Custom Label Input */}
            <Show when={useCustom()}>
              <div>
                <label
                  for="custom-label"
                  style={{
                    display: 'block',
                    'margin-bottom': tempoDesign.spacing.sm,
                    'font-size': tempoDesign.typography.sizes.sm,
                    'font-weight': tempoDesign.typography.weights.medium,
                    color: tempoDesign.colors.foreground,
                  }}
                >
                  Custom Label *
                </label>
                <input
                  id="custom-label"
                  type="text"
                  value={customLabel()}
                  onInput={(e) => setCustomLabel(e.currentTarget.value)}
                  placeholder="Enter custom relationship label..."
                  style={{
                    width: '100%',
                    padding: tempoDesign.spacing.md,
                    background: tempoDesign.colors.background,
                    border: `1px solid ${tempoDesign.colors.input}`,
                    'border-radius': tempoDesign.radius.md,
                    'font-size': tempoDesign.typography.sizes.sm,
                    'font-family': tempoDesign.typography.fontFamily,
                    color: tempoDesign.colors.foreground,
                    outline: 'none',
                  }}
                  maxLength={50}
                />
              </div>
            </Show>

            {/* Bidirectional Toggle - only show for custom relationships */}
            <Show when={useCustom()}>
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
                  <Show
                    when={isBidirectional()}
                    fallback={<ArrowRight size={20} color={tempoDesign.colors.mutedForeground} />}
                  >
                    <ArrowsLeftRight size={20} color={tempoDesign.colors.primary} />
                  </Show>
                  <div>
                    <p
                      style={{
                        margin: 0,
                        'font-size': tempoDesign.typography.sizes.sm,
                        'font-weight': tempoDesign.typography.weights.medium,
                        color: tempoDesign.colors.foreground,
                      }}
                    >
                      Bidirectional
                    </p>
                    <p
                      style={{
                        margin: `${tempoDesign.spacing.xs} 0 0`,
                        'font-size': tempoDesign.typography.sizes.xs,
                        color: tempoDesign.colors.mutedForeground,
                      }}
                    >
                      {isBidirectional()
                        ? 'Both entries will show this link'
                        : 'Only source entry will show this link'}
                    </p>
                  </div>
                </div>
                {/* Toggle Switch */}
                <button
                  onClick={() => setIsBidirectional(!isBidirectional())}
                  style={{
                    position: 'relative',
                    width: '44px',
                    height: '24px',
                    background: isBidirectional()
                      ? tempoDesign.colors.primary
                      : tempoDesign.colors.border,
                    'border-radius': tempoDesign.radius.full,
                    border: 'none',
                    cursor: 'pointer',
                    transition: `background ${tempoDesign.transitions.fast}`,
                    'flex-shrink': 0,
                  }}
                  role="switch"
                  aria-checked={isBidirectional()}
                  aria-label="Toggle bidirectional"
                >
                  <div
                    style={{
                      position: 'absolute',
                      top: '2px',
                      left: isBidirectional() ? '22px' : '2px',
                      width: '20px',
                      height: '20px',
                      background: tempoDesign.colors.foreground,
                      'border-radius': tempoDesign.radius.full,
                      transition: `left ${tempoDesign.transitions.fast}`,
                    }}
                  />
                </button>
              </div>
            </Show>

            {/* Reverse Label Input (when bidirectional custom) */}
            <Show when={useCustom() && isBidirectional()}>
              <div>
                <label
                  for="reverse-label"
                  style={{
                    display: 'block',
                    'margin-bottom': tempoDesign.spacing.sm,
                    'font-size': tempoDesign.typography.sizes.sm,
                    'font-weight': tempoDesign.typography.weights.medium,
                    color: tempoDesign.colors.foreground,
                  }}
                >
                  Reverse Label (optional)
                </label>
                <input
                  id="reverse-label"
                  type="text"
                  value={reverseLabel()}
                  onInput={(e) => setReverseLabel(e.currentTarget.value)}
                  placeholder={`Label when viewing from ${selectedEntry()?.name || 'target'} (defaults to same)`}
                  style={{
                    width: '100%',
                    padding: tempoDesign.spacing.md,
                    background: tempoDesign.colors.background,
                    border: `1px solid ${tempoDesign.colors.input}`,
                    'border-radius': tempoDesign.radius.md,
                    'font-size': tempoDesign.typography.sizes.sm,
                    'font-family': tempoDesign.typography.fontFamily,
                    color: tempoDesign.colors.foreground,
                    outline: 'none',
                  }}
                  maxLength={50}
                />
                <p
                  style={{
                    margin: `${tempoDesign.spacing.sm} 0 0`,
                    'font-size': tempoDesign.typography.sizes.xs,
                    color: tempoDesign.colors.mutedForeground,
                  }}
                >
                  Example: If "{props.sourceEntryName}" is "reports-to" "
                  {selectedEntry()?.name || 'Target'}", then "{selectedEntry()?.name || 'Target'}"
                  might be "manages" "{props.sourceEntryName}"
                </p>
              </div>
            </Show>

            {/* Error */}
            <Show when={error()}>
              <p
                style={{
                  margin: 0,
                  padding: tempoDesign.spacing.md,
                  background: 'rgba(239, 68, 68, 0.1)',
                  border: '1px solid rgba(239, 68, 68, 0.3)',
                  'border-radius': tempoDesign.radius.md,
                  'font-size': tempoDesign.typography.sizes.sm,
                  color: '#EF4444',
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
              'justify-content': 'flex-end',
              gap: tempoDesign.spacing.sm,
              padding: tempoDesign.spacing.lg,
              'border-top': `1px solid ${tempoDesign.colors.cardBorder}`,
            }}
          >
            <Button variant="ghost" onClick={props.onClose}>
              Cancel
            </Button>
            <Button
              variant="default"
              onClick={handleSubmit}
              disabled={isSubmitting() || !canSubmit()}
            >
              <LinkIcon size={16} />
              {isSubmitting() ? 'Linking...' : 'Link'}
            </Button>
          </div>
        </div>
      </div>
    </Show>
  );
};
