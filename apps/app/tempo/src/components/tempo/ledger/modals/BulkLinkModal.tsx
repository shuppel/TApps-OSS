/**
 * Bulk Link Modal
 *
 * Modal for linking multiple ledger entries to a single target entry.
 * All selected entries will be linked with the same relationship type.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Component, Show, For, createSignal, createEffect, createMemo } from 'solid-js';
import {
  X,
  Link as LinkIcon,
  MagnifyingGlass,
  User,
  Buildings,
  CalendarBlank,
  MapPin,
  Cube,
  ArrowsLeftRight,
  ArrowRight,
  Check,
} from 'phosphor-solid';
import { tempoDesign } from '../../theme/tempo-design';
import { Button } from '../../ui/button';
import { Input } from '../../ui/input';
import { Select, type SelectOptionGroup } from '../../ui/select';
import { LedgerService } from '../services/ledger.service';
import {
  type LedgerEntry,
  type LedgerEntryType,
  type RelationshipDefinition,
  getRelationshipsForTypePair,
  groupRelationshipsByCategory,
} from '@shared/core';
import { logger } from '@shared/auth';

const log = logger.create('BulkLinkModal');

const ENTRY_TYPE_ICONS = {
  person: User,
  organization: Buildings,
  event: CalendarBlank,
  place: MapPin,
  thing: Cube,
} as const;

const ENTRY_TYPE_COLORS = {
  person: '#3B82F6',
  organization: '#8B5CF6',
  event: '#EC4899',
  place: '#10B981',
  thing: '#F59E0B',
} as const;

export interface BulkLinkModalProps {
  isOpen: boolean;
  selectedEntries: LedgerEntry[];
  onClose: () => void;
  onComplete: (createdCount: number) => void;
}

export const BulkLinkModal: Component<BulkLinkModalProps> = (props) => {
  const [allEntries, setAllEntries] = createSignal<LedgerEntry[]>([]);
  const [searchQuery, setSearchQuery] = createSignal('');
  const [selectedTarget, setSelectedTarget] = createSignal<LedgerEntry | null>(null);
  const [selectedRelationship, setSelectedRelationship] =
    createSignal<RelationshipDefinition | null>(null);
  const [customLabel, setCustomLabel] = createSignal('');
  const [useCustom, setUseCustom] = createSignal(false);
  const [isBidirectional, setIsBidirectional] = createSignal(true);
  const [reverseLabel, setReverseLabel] = createSignal('');
  const [isSubmitting, setIsSubmitting] = createSignal(false);
  const [error, setError] = createSignal<string | null>(null);

  // Load all entries when modal opens
  createEffect(() => {
    if (props.isOpen) {
      loadEntries();
      resetState();
    }
  });

  const loadEntries = async () => {
    try {
      const entries = await LedgerService.getAllEntries();
      setAllEntries(entries);
    } catch (err) {
      log.error('Failed to load entries', err);
    }
  };

  const resetState = () => {
    setSearchQuery('');
    setSelectedTarget(null);
    setSelectedRelationship(null);
    setCustomLabel('');
    setUseCustom(false);
    setIsBidirectional(true);
    setReverseLabel('');
    setError(null);
  };

  // Get IDs of selected entries (can't link to themselves)
  const selectedIds = createMemo(() => new Set(props.selectedEntries.map((e) => e.id)));

  // Filter entries for target selection
  const filteredEntries = createMemo(() => {
    const query = searchQuery().toLowerCase().trim();
    const excludeIds = selectedIds();

    return allEntries().filter((entry) => {
      // Exclude selected entries
      if (excludeIds.has(entry.id)) return false;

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

  // Get dominant type from selected entries (for relationship suggestions)
  const dominantSourceType = createMemo((): LedgerEntryType => {
    const typeCounts: Record<LedgerEntryType, number> = {
      person: 0,
      organization: 0,
      event: 0,
      place: 0,
      thing: 0,
    };
    for (const entry of props.selectedEntries) {
      typeCounts[entry.type]++;
    }
    let maxType: LedgerEntryType = 'thing';
    let maxCount = 0;
    for (const [type, count] of Object.entries(typeCounts)) {
      if (count > maxCount) {
        maxCount = count;
        maxType = type as LedgerEntryType;
      }
    }
    return maxType;
  });

  // Get available relationships based on dominant source type and target type
  const availableRelationships = createMemo(() => {
    const target = selectedTarget();
    if (!target) return [];
    return getRelationshipsForTypePair(dominantSourceType(), target.type);
  });

  // Group relationships by category for display
  const relationshipSelectOptions = createMemo((): SelectOptionGroup[] => {
    const grouped = groupRelationshipsByCategory(availableRelationships());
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

  // Preview: count how many links will be created (excluding already-linked entries)
  // For simplicity, we'll just show the count of selected entries
  const willCreateCount = createMemo(() => {
    if (!selectedTarget()) return 0;
    // In production, we'd check existing relations, but for now show max possible
    return props.selectedEntries.length;
  });

  const handleSubmit = async () => {
    const target = selectedTarget();
    if (!target) {
      setError('Please select a target entry');
      return;
    }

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
      const sourceIds = props.selectedEntries.map((e) => e.id);
      const createdCount = await LedgerService.bulkCreateRelations(
        sourceIds,
        target.id,
        label,
        isBidirectional() ? computedReverseLabel : undefined,
        isBidirectional()
      );

      log.info(`Bulk created ${createdCount} relations to "${target.name}" with label "${label}"`);
      props.onComplete(createdCount);
    } catch (err) {
      log.error('Bulk link creation failed', err);
      setError(err instanceof Error ? err.message : 'Operation failed');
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
    if (!selectedTarget()) return false;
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
            'max-width': '520px',
            'max-height': '90vh',
            overflow: 'auto',
            background: tempoDesign.colors.card,
            border: `1px solid ${tempoDesign.colors.cardBorder}`,
            'border-radius': tempoDesign.radius.xl,
            'box-shadow': tempoDesign.shadows.lg,
          }}
          role="dialog"
          aria-modal="true"
          aria-labelledby="bulk-link-title"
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
              <div
                style={{
                  width: '36px',
                  height: '36px',
                  'border-radius': tempoDesign.radius.md,
                  background: `${tempoDesign.colors.primary}15`,
                  display: 'flex',
                  'align-items': 'center',
                  'justify-content': 'center',
                }}
              >
                <LinkIcon size={20} color={tempoDesign.colors.primary} weight="duotone" />
              </div>
              <div>
                <h2
                  id="bulk-link-title"
                  style={{
                    margin: 0,
                    'font-size': tempoDesign.typography.sizes.lg,
                    'font-weight': tempoDesign.typography.weights.semibold,
                    color: tempoDesign.colors.foreground,
                  }}
                >
                  Link Entries
                </h2>
                <p
                  style={{
                    margin: 0,
                    'font-size': tempoDesign.typography.sizes.xs,
                    color: tempoDesign.colors.mutedForeground,
                  }}
                >
                  Link {props.selectedEntries.length} entries to a target
                </p>
              </div>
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
            {/* Search for Target */}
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
                Link to Entry
              </label>
              <div style={{ position: 'relative' }}>
                <MagnifyingGlass
                  size={16}
                  style={{
                    position: 'absolute',
                    left: '12px',
                    top: '50%',
                    transform: 'translateY(-50%)',
                    color: tempoDesign.colors.mutedForeground,
                    'pointer-events': 'none',
                  }}
                />
                <Input
                  type="text"
                  value={searchQuery()}
                  onInput={(e) => setSearchQuery(e.currentTarget.value)}
                  placeholder="Search entries..."
                  style={{
                    'padding-left': '36px',
                  }}
                />
              </div>
            </div>

            {/* Target Entry List */}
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
                <For each={filteredEntries().slice(0, 50)}>
                  {(entry) => {
                    const Icon = ENTRY_TYPE_ICONS[entry.type];
                    const color = ENTRY_TYPE_COLORS[entry.type];
                    const isSelected = () => selectedTarget()?.id === entry.id;

                    return (
                      <button
                        onClick={() => setSelectedTarget(entry)}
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
                          <Check size={16} color={tempoDesign.colors.primary} weight="bold" />
                        </Show>
                      </button>
                    );
                  }}
                </For>
              </Show>
            </div>

            {/* Selected Target Display */}
            <Show when={selectedTarget()}>
              {(target) => {
                const Icon = ENTRY_TYPE_ICONS[target().type];
                const color = ENTRY_TYPE_COLORS[target().type];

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
                        Link Target
                      </span>
                      <p
                        style={{
                          margin: `${tempoDesign.spacing.xs} 0 0`,
                          'font-size': tempoDesign.typography.sizes.base,
                          'font-weight': tempoDesign.typography.weights.medium,
                          color: tempoDesign.colors.foreground,
                        }}
                      >
                        {target().name}
                      </p>
                    </div>
                    <button
                      onClick={() => setSelectedTarget(null)}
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
            <Show when={selectedTarget()}>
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
                      ? `All linked entries will show "${selectedRelationship()?.label}"`
                      : `Selected entries "${selectedRelationship()?.label}" ${selectedTarget()?.name} / ${selectedTarget()?.name} "${selectedRelationship()?.reverseLabel}" selected entries`}
                  </p>
                </Show>
              </div>
            </Show>

            {/* Custom Label Input */}
            <Show when={useCustom() && selectedTarget()}>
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
                  Custom Label *
                </label>
                <Input
                  type="text"
                  value={customLabel()}
                  onInput={(e) => setCustomLabel(e.currentTarget.value)}
                  placeholder="Enter custom relationship label..."
                  maxLength={50}
                />
              </div>
            </Show>

            {/* Bidirectional Toggle (for custom) */}
            <Show when={useCustom() && selectedTarget()}>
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
                        ? 'Target will also link back to selected entries'
                        : 'Only selected entries will show link'}
                    </p>
                  </div>
                </div>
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

            {/* Reverse Label (for custom bidirectional) */}
            <Show when={useCustom() && isBidirectional() && selectedTarget()}>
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
                  Reverse Label (optional)
                </label>
                <Input
                  type="text"
                  value={reverseLabel()}
                  onInput={(e) => setReverseLabel(e.currentTarget.value)}
                  placeholder={`Label from ${selectedTarget()?.name}'s perspective (defaults to same)`}
                  maxLength={50}
                />
              </div>
            </Show>

            {/* Preview */}
            <Show
              when={
                selectedTarget() &&
                (selectedRelationship() || (useCustom() && customLabel().trim()))
              }
            >
              <div
                style={{
                  padding: tempoDesign.spacing.md,
                  background: `${tempoDesign.colors.primary}10`,
                  border: `1px solid ${tempoDesign.colors.primary}30`,
                  'border-radius': tempoDesign.radius.md,
                }}
              >
                <p
                  style={{
                    margin: 0,
                    'font-size': tempoDesign.typography.sizes.sm,
                    color: tempoDesign.colors.foreground,
                  }}
                >
                  <strong>{willCreateCount()}</strong> {willCreateCount() === 1 ? 'link' : 'links'}{' '}
                  will be created to <strong>{selectedTarget()?.name}</strong>
                  <br />
                  <span
                    style={{
                      'font-size': tempoDesign.typography.sizes.xs,
                      color: tempoDesign.colors.mutedForeground,
                    }}
                  >
                    Existing links will be skipped
                  </span>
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
              {isSubmitting() ? 'Creating Links...' : `Create ${willCreateCount()} Links`}
            </Button>
          </div>
        </div>
      </div>
    </Show>
  );
};
