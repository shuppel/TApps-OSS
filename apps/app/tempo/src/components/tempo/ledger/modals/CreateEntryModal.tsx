/**
 * Create Entry Modal
 *
 * Modal for creating new ledger entries with type selection,
 * type-specific fields, external links, tags, and relationships.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Component, Show, createSignal, For, createEffect, createMemo } from 'solid-js';
import {
  X,
  User,
  MapPin,
  Buildings,
  CalendarBlank,
  Cube,
  Plus,
  Tag,
  Globe,
  Trash,
  Link as LinkIcon,
  MagnifyingGlass,
  ArrowsLeftRight,
  ArrowRight,
} from 'phosphor-solid';
import { tempoDesign } from '../../theme/tempo-design';
import { Grid } from '@shared/ui';
import { Button } from '../../ui/button';
import { Select, type SelectOptionGroup } from '../../ui/select';
import { NeoCheckbox } from '../../ui/neo-checkbox';
import { LedgerService } from '../services/ledger.service';
import {
  type LedgerEntryType,
  type LedgerEntry,
  type RelationshipDefinition,
  LEDGER_ENTRY_TYPES,
  DEFAULT_CHECKIN_TEMPLATES,
  getRelationshipsForTypePair,
  groupRelationshipsByCategory,
} from '@shared/core';
import { logger } from '@shared/auth';
import { TagAutocomplete, RecurrenceConfig, type RecurrenceValue } from '../../shared';
import { ModalScrollContainer } from '../../ui/scroll-container';

const log = logger.create('CreateEntryModal');

export interface CreateEntryModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreated: () => void;
}

const ENTRY_TYPES: { type: LedgerEntryType; label: string; icon: typeof User; color: string }[] = [
  { type: 'person', label: 'Person', icon: User, color: tempoDesign.colors.entryTypes.person },
  {
    type: 'organization',
    label: 'Org',
    icon: Buildings,
    color: tempoDesign.colors.entryTypes.organization,
  },
  {
    type: 'event',
    label: 'Event',
    icon: CalendarBlank,
    color: tempoDesign.colors.entryTypes.event,
  },
  { type: 'place', label: 'Place', icon: MapPin, color: tempoDesign.colors.entryTypes.place },
  { type: 'thing', label: 'Thing', icon: Cube, color: tempoDesign.colors.entryTypes.thing },
];

const PLACE_TYPES = [
  { value: 'office', label: 'Office' },
  { value: 'venue', label: 'Venue' },
  { value: 'home', label: 'Home' },
  { value: 'remote', label: 'Remote' },
  { value: 'other', label: 'Other' },
] as const;

const THING_CATEGORIES = [
  { value: 'asset', label: 'Asset' },
  { value: 'concept', label: 'Concept' },
  { value: 'action', label: 'Action' },
  { value: 'tool', label: 'Tool' },
  { value: 'artifact', label: 'Artifact' },
  { value: 'document', label: 'Document' },
  { value: 'other', label: 'Other' },
] as const;

const ENTRY_TYPE_COLORS = {
  person: tempoDesign.colors.entryTypes.person,
  organization: tempoDesign.colors.entryTypes.organization,
  event: tempoDesign.colors.entryTypes.event,
  place: tempoDesign.colors.entryTypes.place,
  thing: tempoDesign.colors.entryTypes.thing,
} as const;

const ENTRY_TYPE_ICONS = {
  person: User,
  organization: Buildings,
  event: CalendarBlank,
  place: MapPin,
  thing: Cube,
} as const;

interface PendingRelationship {
  id: string;
  targetEntry: LedgerEntry;
  label: string;
  reverseLabel?: string;
  bidirectional: boolean;
}

export const CreateEntryModal: Component<CreateEntryModalProps> = (props) => {
  // Core fields
  const [entryType, setEntryType] = createSignal<LedgerEntryType>('person');
  const [name, setName] = createSignal('');
  const [description, setDescription] = createSignal('');

  // Type-specific fields - Person
  const [personRole, setPersonRole] = createSignal('');
  const [personEmail, setPersonEmail] = createSignal('');
  const [personPhone, setPersonPhone] = createSignal('');

  // Type-specific fields - Organization
  const [orgIndustry, setOrgIndustry] = createSignal('');
  const [orgHeadquarters, setOrgHeadquarters] = createSignal('');
  const [orgWebsite, setOrgWebsite] = createSignal('');

  // Type-specific fields - Event
  const [eventStartDate, setEventStartDate] = createSignal('');
  const [eventEndDate, setEventEndDate] = createSignal('');
  const [eventLocation, setEventLocation] = createSignal('');
  const [eventIsVirtual, setEventIsVirtual] = createSignal(false);
  const [eventVirtualLink, setEventVirtualLink] = createSignal('');

  // Recurrence (cadence) configuration - for Event type
  const [recurrenceEnabled, setRecurrenceEnabled] = createSignal(false);
  const [recurrence, setRecurrence] = createSignal<RecurrenceValue | undefined>(undefined);
  const [durationMinutes, setDurationMinutes] = createSignal<number>(30);

  // Type-specific fields - Place
  const [placeAddress, setPlaceAddress] = createSignal('');
  const [placeType, setPlaceType] = createSignal<'office' | 'venue' | 'home' | 'remote' | 'other'>(
    'other'
  );
  const [placeIsVirtual, setPlaceIsVirtual] = createSignal(false);
  const [placeVirtualLink, setPlaceVirtualLink] = createSignal('');

  // Type-specific fields - Thing
  const [thingCategory, setThingCategory] = createSignal<
    'asset' | 'concept' | 'action' | 'tool' | 'artifact' | 'document' | 'other'
  >('other');

  // External links
  const [links, setLinks] = createSignal<{ id: string; url: string; label: string }[]>([]);
  const [linkUrl, setLinkUrl] = createSignal('');
  const [linkLabel, setLinkLabel] = createSignal('');
  const [linkLabelSuggestions, setLinkLabelSuggestions] = createSignal<string[]>([]);

  // Tags
  const [tags, setTags] = createSignal<string[]>([]);
  const [tagInput, setTagInput] = createSignal('');

  // Relationships
  const [allEntries, setAllEntries] = createSignal<LedgerEntry[]>([]);
  const [pendingRelationships, setPendingRelationships] = createSignal<PendingRelationship[]>([]);
  const [relationshipSearch, setRelationshipSearch] = createSignal('');
  const [selectedTargetEntry, setSelectedTargetEntry] = createSignal<LedgerEntry | null>(null);
  const [selectedRelationship, setSelectedRelationship] =
    createSignal<RelationshipDefinition | null>(null);
  const [useCustomRelationship, setUseCustomRelationship] = createSignal(false);
  const [customRelationshipLabel, setCustomRelationshipLabel] = createSignal('');
  const [relationshipBidirectional, setRelationshipBidirectional] = createSignal(true);
  const [customReverseLabel, setCustomReverseLabel] = createSignal('');

  // State
  const [isSubmitting, setIsSubmitting] = createSignal(false);
  const [error, setError] = createSignal<string | null>(null);

  // Computed: Available relationships for current type pair
  const availableRelationships = createMemo(() => {
    const target = selectedTargetEntry();
    if (!target) return [];
    return getRelationshipsForTypePair(entryType(), target.type);
  });

  // Computed: Group relationships by category for dropdown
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

  // Computed: Filter entries based on search, excluding already-added relationships
  const filteredEntries = createMemo(() => {
    const query = relationshipSearch().toLowerCase().trim();
    const pendingIds = new Set(pendingRelationships().map((r) => r.targetEntry.id));

    return allEntries().filter((entry) => {
      // Exclude entries already in pending relationships
      if (pendingIds.has(entry.id)) return false;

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

  // Auto-select first relationship when target entry changes
  createEffect(() => {
    const target = selectedTargetEntry();
    const relationships = availableRelationships();

    if (target && relationships.length > 0 && !useCustomRelationship()) {
      setSelectedRelationship(relationships[0]);
      setRelationshipBidirectional(!relationships[0].symmetric);
      setCustomReverseLabel(relationships[0].reverseLabel);
    } else if (!target) {
      setSelectedRelationship(null);
    }
  });

  // Load link label suggestions and all entries when modal opens
  createEffect(() => {
    if (props.isOpen) {
      LedgerService.getLinkLabels().then((labels) => {
        setLinkLabelSuggestions(labels);
      });
      LedgerService.getAllEntries().then(setAllEntries);
    }
  });

  // Reset form when modal opens
  createEffect(() => {
    if (props.isOpen) {
      resetForm();
    }
  });

  const resetForm = () => {
    setEntryType('person');
    setName('');
    setDescription('');
    // Person
    setPersonRole('');
    setPersonEmail('');
    setPersonPhone('');
    // Organization
    setOrgIndustry('');
    setOrgHeadquarters('');
    setOrgWebsite('');
    // Event
    setEventStartDate('');
    setEventEndDate('');
    setEventLocation('');
    setEventIsVirtual(false);
    setEventVirtualLink('');
    // Recurrence (cadence)
    setRecurrenceEnabled(false);
    setRecurrence(undefined);
    setDurationMinutes(30);
    // Place
    setPlaceAddress('');
    setPlaceType('other');
    setPlaceIsVirtual(false);
    setPlaceVirtualLink('');
    // Thing
    setThingCategory('other');
    // Links & Tags
    setLinks([]);
    setLinkUrl('');
    setLinkLabel('');
    setTags([]);
    setTagInput('');
    // Relationships
    setAllEntries([]);
    setPendingRelationships([]);
    setRelationshipSearch('');
    setSelectedTargetEntry(null);
    setSelectedRelationship(null);
    setUseCustomRelationship(false);
    setCustomRelationshipLabel('');
    setRelationshipBidirectional(true);
    setCustomReverseLabel('');
    // State
    setError(null);
  };

  const handleAddLink = () => {
    const url = linkUrl().trim();
    const label = linkLabel().trim();
    if (!url || !label) return;

    setLinks([...links(), { id: globalThis.crypto.randomUUID(), url, label }]);
    setLinkUrl('');
    setLinkLabel('');
  };

  const handleRemoveLink = (id: string) => {
    setLinks(links().filter((l) => l.id !== id));
  };

  const handleAddTag = () => {
    const tag = tagInput().trim().toLowerCase();
    if (tag && !tags().includes(tag) && tags().length < 20) {
      setTags([...tags(), tag]);
      setTagInput('');
    }
  };

  const handleRemoveTag = (tag: string) => {
    setTags(tags().filter((t) => t !== tag));
  };

  const handleAddRelationship = () => {
    const target = selectedTargetEntry();
    if (!target) return;

    const relationship = selectedRelationship();
    const label = useCustomRelationship() ? customRelationshipLabel().trim() : relationship?.label;
    if (!label) return;

    const reverseLabel = useCustomRelationship()
      ? customReverseLabel().trim() || label
      : (relationship?.reverseLabel ?? label);

    const newRelationship: PendingRelationship = {
      id: globalThis.crypto.randomUUID(),
      targetEntry: target,
      label,
      reverseLabel: relationshipBidirectional() ? reverseLabel : undefined,
      bidirectional: relationshipBidirectional(),
    };

    setPendingRelationships([...pendingRelationships(), newRelationship]);

    // Reset picker state
    setSelectedTargetEntry(null);
    setSelectedRelationship(null);
    setUseCustomRelationship(false);
    setCustomRelationshipLabel('');
    setRelationshipBidirectional(true);
    setCustomReverseLabel('');
    setRelationshipSearch('');
  };

  const handleRemoveRelationship = (id: string) => {
    setPendingRelationships(pendingRelationships().filter((r) => r.id !== id));
  };

  const handleSubmit = async () => {
    const entryName = name().trim();
    if (!entryName) {
      setError('Name is required');
      return;
    }

    setIsSubmitting(true);
    setError(null);

    try {
      // Build type-specific metadata
      let personMeta, organizationMeta, eventMeta, placeMeta, thingMeta;

      if (entryType() === 'person') {
        personMeta = {
          role: personRole().trim() || undefined,
          email: personEmail().trim() || undefined,
          phone: personPhone().trim() || undefined,
        };
      } else if (entryType() === 'organization') {
        organizationMeta = {
          industry: orgIndustry().trim() || undefined,
          headquarters: orgHeadquarters().trim() || undefined,
          website: orgWebsite().trim() || undefined,
        };
      } else if (entryType() === 'event') {
        eventMeta = {
          startDate: eventStartDate() || undefined,
          endDate: eventEndDate() || undefined,
          location: eventLocation().trim() || undefined,
          isVirtual: eventIsVirtual(),
          virtualLink: eventVirtualLink().trim() || undefined,
          durationMinutes: recurrenceEnabled() ? durationMinutes() : undefined,
        };
      } else if (entryType() === 'place') {
        placeMeta = {
          address: placeAddress().trim() || undefined,
          placeType: placeType(),
          isVirtual: placeIsVirtual(),
          virtualLink: placeVirtualLink().trim() || undefined,
        };
      } else if (entryType() === 'thing') {
        thingMeta = {
          category: thingCategory(),
        };
      }

      const createdEntry = await LedgerService.createEntry({
        type: entryType(),
        name: entryName,
        description: description().trim() || undefined,
        status: 'active',
        links: links().length > 0 ? links() : undefined,
        tags: tags().length > 0 ? tags() : undefined,
        personMeta,
        organizationMeta,
        eventMeta,
        placeMeta,
        thingMeta,
        checkInTemplate: DEFAULT_CHECKIN_TEMPLATES[entryType()],
        recurrence: recurrenceEnabled() ? recurrence() : undefined,
      });

      // Create relationships
      for (const rel of pendingRelationships()) {
        try {
          await LedgerService.createRelation({
            sourceId: createdEntry.id,
            targetId: rel.targetEntry.id,
            sourceToTargetLabel: rel.label,
            targetToSourceLabel: rel.bidirectional ? rel.reverseLabel : undefined,
            bidirectional: rel.bidirectional,
          });
        } catch (relErr) {
          log.error('Failed to create relationship', relErr);
          // Continue with other relationships even if one fails
        }
      }

      log.info(`Created ledger entry: ${entryName}`);
      props.onCreated();
    } catch (err) {
      log.error('Failed to create entry', err);
      setError('Failed to create entry. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleKeyDown = (e: globalThis.KeyboardEvent) => {
    if (e.key === 'Escape') {
      props.onClose();
    }
  };

  // Common input styles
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

  const sectionLabelStyle = {
    display: 'flex',
    'align-items': 'center',
    gap: tempoDesign.spacing.sm,
    'margin-bottom': tempoDesign.spacing.md,
    'font-size': tempoDesign.typography.sizes.sm,
    'font-weight': tempoDesign.typography.weights.semibold,
    color: tempoDesign.colors.mutedForeground,
    'text-transform': 'uppercase' as const,
    'letter-spacing': '0.5px',
  };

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
            display: 'flex',
            'flex-direction': 'column',
            background: tempoDesign.colors.card,
            border: `1px solid ${tempoDesign.colors.cardBorder}`,
            'border-radius': tempoDesign.radius.xl,
            'box-shadow': tempoDesign.shadows.lg,
          }}
          role="dialog"
          aria-modal="true"
          aria-labelledby="create-entry-title"
        >
          {/* Header */}
          <div
            style={{
              display: 'flex',
              'align-items': 'center',
              'justify-content': 'space-between',
              padding: tempoDesign.spacing.lg,
              'border-bottom': `1px solid ${tempoDesign.colors.cardBorder}`,
              'flex-shrink': 0,
            }}
          >
            <h2
              id="create-entry-title"
              style={{
                margin: 0,
                'font-size': tempoDesign.typography.sizes.lg,
                'font-weight': tempoDesign.typography.weights.semibold,
                color: tempoDesign.colors.foreground,
              }}
            >
              Create New Entry
            </h2>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => props.onClose()}
              style={{
                width: '36px',
                height: '36px',
                'border-radius': tempoDesign.radius.full,
              }}
              aria-label="Close"
            >
              <X size={20} />
            </Button>
          </div>

          {/* Content - Scrollable with dark mode scrollbar */}
          <ModalScrollContainer
            style={{
              padding: tempoDesign.spacing.lg,
              display: 'flex',
              'flex-direction': 'column',
              gap: tempoDesign.spacing.xl,
              flex: '1',
            }}
          >
            {/* Type Selection Grid */}
            <div>
              <label style={labelStyle}>Type</label>
              <Grid columns={5} gap="sm">
                <For each={ENTRY_TYPES}>
                  {(type) => {
                    const isSelected = () => entryType() === type.type;
                    const Icon = type.icon;

                    // Reactive color and weight
                    const iconColor = () =>
                      isSelected() ? type.color : tempoDesign.colors.mutedForeground;
                    const iconWeight = () =>
                      isSelected() ? ('duotone' as const) : ('regular' as const);

                    return (
                      <button
                        onClick={() => setEntryType(type.type)}
                        style={{
                          display: 'flex',
                          'flex-direction': 'column',
                          'align-items': 'center',
                          gap: tempoDesign.spacing.xs,
                          padding: tempoDesign.spacing.md,
                          background: isSelected()
                            ? `${type.color}15`
                            : tempoDesign.colors.secondary,
                          border: `2px solid ${isSelected() ? type.color : 'transparent'}`,
                          'border-radius': tempoDesign.radius.lg,
                          cursor: 'pointer',
                          transition: `all ${tempoDesign.transitions.fast}`,
                          'min-height': '72px',
                        }}
                      >
                        <div style={{ color: iconColor() }}>
                          <Icon size={24} weight={iconWeight()} />
                        </div>
                        <span
                          style={{
                            'font-size': tempoDesign.typography.sizes.xs,
                            'font-weight': isSelected()
                              ? tempoDesign.typography.weights.semibold
                              : tempoDesign.typography.weights.normal,
                            color: isSelected()
                              ? type.color
                              : tempoDesign.colors.secondaryForeground,
                          }}
                        >
                          {type.label}
                        </span>
                      </button>
                    );
                  }}
                </For>
              </Grid>
            </div>

            {/* Basic Fields */}
            <div>
              <label for="entry-name" style={labelStyle}>
                Name *
              </label>
              <input
                id="entry-name"
                type="text"
                value={name()}
                onInput={(e) => setName(e.currentTarget.value)}
                placeholder={`Enter ${LEDGER_ENTRY_TYPES[entryType()].label.toLowerCase()} name`}
                style={inputStyle}
                maxLength={200}
              />
            </div>

            <div>
              <label for="entry-description" style={labelStyle}>
                Description
              </label>
              <textarea
                id="entry-description"
                value={description()}
                onInput={(e) => setDescription(e.currentTarget.value)}
                placeholder="Optional description..."
                rows={2}
                style={{
                  ...inputStyle,
                  resize: 'vertical',
                  'min-height': '60px',
                }}
                maxLength={2000}
              />
            </div>

            {/* Type-Specific Fields */}
            <Show when={entryType() === 'person'}>
              <div
                style={{
                  display: 'flex',
                  'flex-direction': 'column',
                  gap: tempoDesign.spacing.md,
                  padding: tempoDesign.spacing.md,
                  background: tempoDesign.colors.secondary,
                  'border-radius': tempoDesign.radius.lg,
                }}
              >
                <div style={sectionLabelStyle}>
                  <User size={14} />
                  Person Details
                </div>
                <div>
                  <label for="person-role" style={labelStyle}>
                    Role / Title
                  </label>
                  <input
                    id="person-role"
                    type="text"
                    value={personRole()}
                    onInput={(e) => setPersonRole(e.currentTarget.value)}
                    placeholder="e.g., Product Manager at Acme"
                    style={inputStyle}
                    maxLength={100}
                  />
                </div>
                <Grid columns={2} gap="md">
                  <div>
                    <label for="person-email" style={labelStyle}>
                      Email
                    </label>
                    <input
                      id="person-email"
                      type="email"
                      value={personEmail()}
                      onInput={(e) => setPersonEmail(e.currentTarget.value)}
                      placeholder="email@example.com"
                      style={inputStyle}
                    />
                  </div>
                  <div>
                    <label for="person-phone" style={labelStyle}>
                      Phone
                    </label>
                    <input
                      id="person-phone"
                      type="tel"
                      value={personPhone()}
                      onInput={(e) => setPersonPhone(e.currentTarget.value)}
                      placeholder="+1 555-123-4567"
                      style={inputStyle}
                      maxLength={30}
                    />
                  </div>
                </Grid>
              </div>
            </Show>

            <Show when={entryType() === 'organization'}>
              <div
                style={{
                  display: 'flex',
                  'flex-direction': 'column',
                  gap: tempoDesign.spacing.md,
                  padding: tempoDesign.spacing.md,
                  background: tempoDesign.colors.secondary,
                  'border-radius': tempoDesign.radius.lg,
                }}
              >
                <div style={sectionLabelStyle}>
                  <Buildings size={14} />
                  Organization Details
                </div>
                <div>
                  <label for="org-industry" style={labelStyle}>
                    Industry
                  </label>
                  <input
                    id="org-industry"
                    type="text"
                    value={orgIndustry()}
                    onInput={(e) => setOrgIndustry(e.currentTarget.value)}
                    placeholder="e.g., Technology, Healthcare"
                    style={inputStyle}
                    maxLength={100}
                  />
                </div>
                <div>
                  <label for="org-headquarters" style={labelStyle}>
                    Headquarters
                  </label>
                  <input
                    id="org-headquarters"
                    type="text"
                    value={orgHeadquarters()}
                    onInput={(e) => setOrgHeadquarters(e.currentTarget.value)}
                    placeholder="e.g., San Francisco, CA"
                    style={inputStyle}
                    maxLength={200}
                  />
                </div>
                <div>
                  <label for="org-website" style={labelStyle}>
                    Website
                  </label>
                  <input
                    id="org-website"
                    type="url"
                    value={orgWebsite()}
                    onInput={(e) => setOrgWebsite(e.currentTarget.value)}
                    placeholder="https://example.com"
                    style={inputStyle}
                  />
                </div>
              </div>
            </Show>

            <Show when={entryType() === 'event'}>
              <div
                style={{
                  display: 'flex',
                  'flex-direction': 'column',
                  gap: tempoDesign.spacing.md,
                  padding: tempoDesign.spacing.md,
                  background: tempoDesign.colors.secondary,
                  'border-radius': tempoDesign.radius.lg,
                }}
              >
                <div style={sectionLabelStyle}>
                  <CalendarBlank size={14} />
                  Event Details
                </div>
                <Grid columns={2} gap="md">
                  <div>
                    <label for="event-start" style={labelStyle}>
                      Start Date
                    </label>
                    <input
                      id="event-start"
                      type="datetime-local"
                      value={eventStartDate()}
                      onInput={(e) => setEventStartDate(e.currentTarget.value)}
                      style={inputStyle}
                    />
                  </div>
                  <div>
                    <label for="event-end" style={labelStyle}>
                      End Date
                    </label>
                    <input
                      id="event-end"
                      type="datetime-local"
                      value={eventEndDate()}
                      onInput={(e) => setEventEndDate(e.currentTarget.value)}
                      style={inputStyle}
                    />
                  </div>
                </Grid>
                <div>
                  <label for="event-location" style={labelStyle}>
                    Location
                  </label>
                  <input
                    id="event-location"
                    type="text"
                    value={eventLocation()}
                    onInput={(e) => setEventLocation(e.currentTarget.value)}
                    placeholder="e.g., Conference Room A"
                    style={inputStyle}
                    maxLength={200}
                  />
                </div>
                <div
                  style={{
                    display: 'flex',
                    'align-items': 'center',
                    gap: tempoDesign.spacing.sm,
                    cursor: 'pointer',
                  }}
                  onClick={() => setEventIsVirtual(!eventIsVirtual())}
                >
                  <NeoCheckbox
                    checked={eventIsVirtual()}
                    onChange={setEventIsVirtual}
                    size="sm"
                    aria-label="Virtual event"
                  />
                  <span
                    style={{
                      'font-size': tempoDesign.typography.sizes.sm,
                      color: tempoDesign.colors.foreground,
                    }}
                  >
                    Virtual event
                  </span>
                </div>
                <Show when={eventIsVirtual()}>
                  <div>
                    <label for="event-virtual-link" style={labelStyle}>
                      Virtual Link
                    </label>
                    <input
                      id="event-virtual-link"
                      type="url"
                      value={eventVirtualLink()}
                      onInput={(e) => setEventVirtualLink(e.currentTarget.value)}
                      placeholder="https://zoom.us/j/..."
                      style={inputStyle}
                    />
                  </div>
                </Show>
              </div>

              {/* Recurrence Configuration (Cadence) */}
              <RecurrenceConfig
                enabled={recurrenceEnabled()}
                onEnabledChange={setRecurrenceEnabled}
                recurrence={recurrence()}
                onRecurrenceChange={setRecurrence}
                durationMinutes={durationMinutes()}
                onDurationChange={setDurationMinutes}
                startDate={eventStartDate()}
              />
            </Show>

            <Show when={entryType() === 'place'}>
              <div
                style={{
                  display: 'flex',
                  'flex-direction': 'column',
                  gap: tempoDesign.spacing.md,
                  padding: tempoDesign.spacing.md,
                  background: tempoDesign.colors.secondary,
                  'border-radius': tempoDesign.radius.lg,
                }}
              >
                <div style={sectionLabelStyle}>
                  <MapPin size={14} />
                  Place Details
                </div>
                <div>
                  <label style={labelStyle}>Place Type</label>
                  <Select
                    value={placeType()}
                    onChange={(value) =>
                      setPlaceType(value as 'office' | 'venue' | 'home' | 'remote' | 'other')
                    }
                    options={PLACE_TYPES.map((t) => ({ value: t.value, label: t.label }))}
                    aria-label="Place type"
                  />
                </div>
                <div>
                  <label for="place-address" style={labelStyle}>
                    Address
                  </label>
                  <input
                    id="place-address"
                    type="text"
                    value={placeAddress()}
                    onInput={(e) => setPlaceAddress(e.currentTarget.value)}
                    placeholder="e.g., 123 Main St, City, State"
                    style={inputStyle}
                    maxLength={500}
                  />
                </div>
                <div
                  style={{
                    display: 'flex',
                    'align-items': 'center',
                    gap: tempoDesign.spacing.sm,
                    cursor: 'pointer',
                  }}
                  onClick={() => setPlaceIsVirtual(!placeIsVirtual())}
                >
                  <NeoCheckbox
                    checked={placeIsVirtual()}
                    onChange={setPlaceIsVirtual}
                    size="sm"
                    aria-label="Virtual location"
                  />
                  <span
                    style={{
                      'font-size': tempoDesign.typography.sizes.sm,
                      color: tempoDesign.colors.foreground,
                    }}
                  >
                    Virtual location
                  </span>
                </div>
                <Show when={placeIsVirtual()}>
                  <div>
                    <label for="place-virtual-link" style={labelStyle}>
                      Virtual Link
                    </label>
                    <input
                      id="place-virtual-link"
                      type="url"
                      value={placeVirtualLink()}
                      onInput={(e) => setPlaceVirtualLink(e.currentTarget.value)}
                      placeholder="https://..."
                      style={inputStyle}
                    />
                  </div>
                </Show>
              </div>
            </Show>

            <Show when={entryType() === 'thing'}>
              <div
                style={{
                  display: 'flex',
                  'flex-direction': 'column',
                  gap: tempoDesign.spacing.md,
                  padding: tempoDesign.spacing.md,
                  background: tempoDesign.colors.secondary,
                  'border-radius': tempoDesign.radius.lg,
                }}
              >
                <div style={sectionLabelStyle}>
                  <Cube size={14} />
                  Thing Details
                </div>
                <div>
                  <label style={labelStyle}>Category</label>
                  <Select
                    value={thingCategory()}
                    onChange={(value) =>
                      setThingCategory(
                        value as
                          | 'asset'
                          | 'concept'
                          | 'action'
                          | 'tool'
                          | 'artifact'
                          | 'document'
                          | 'other'
                      )
                    }
                    options={THING_CATEGORIES.map((c) => ({ value: c.value, label: c.label }))}
                    aria-label="Thing category"
                  />
                </div>
              </div>
            </Show>

            {/* External Links Section */}
            <div>
              <div style={sectionLabelStyle}>
                <Globe size={14} />
                External Links
              </div>

              {/* Added links list */}
              <Show when={links().length > 0}>
                <div
                  style={{
                    display: 'flex',
                    'flex-direction': 'column',
                    gap: tempoDesign.spacing.sm,
                    'margin-bottom': tempoDesign.spacing.md,
                  }}
                >
                  <For each={links()}>
                    {(link) => (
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
                        <Globe size={14} color={tempoDesign.colors.mutedForeground} />
                        <span
                          style={{
                            flex: 1,
                            'font-size': tempoDesign.typography.sizes.sm,
                            color: tempoDesign.colors.foreground,
                            overflow: 'hidden',
                            'text-overflow': 'ellipsis',
                            'white-space': 'nowrap',
                          }}
                        >
                          <strong>{link.label}:</strong>{' '}
                          <span style={{ color: tempoDesign.colors.mutedForeground }}>
                            {link.url}
                          </span>
                        </span>
                        <button
                          onClick={() => handleRemoveLink(link.id)}
                          style={{
                            display: 'flex',
                            'align-items': 'center',
                            'justify-content': 'center',
                            width: '24px',
                            height: '24px',
                            background: 'transparent',
                            border: 'none',
                            'border-radius': tempoDesign.radius.sm,
                            cursor: 'pointer',
                            color: tempoDesign.colors.mutedForeground,
                          }}
                          aria-label={`Remove link ${link.label}`}
                        >
                          <Trash size={14} />
                        </button>
                      </div>
                    )}
                  </For>
                </div>
              </Show>

              {/* Add link inputs */}
              <div
                style={{
                  display: 'flex',
                  'flex-direction': 'column',
                  gap: tempoDesign.spacing.sm,
                }}
              >
                <Grid columns={2} gap="sm">
                  <input
                    type="text"
                    value={linkLabel()}
                    onInput={(e) => setLinkLabel(e.currentTarget.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && linkUrl() && linkLabel()) {
                        e.preventDefault();
                        handleAddLink();
                      }
                    }}
                    placeholder="Label (e.g., LinkedIn)"
                    list="link-label-suggestions"
                    style={{
                      ...inputStyle,
                      padding: tempoDesign.spacing.sm,
                    }}
                    maxLength={100}
                  />
                  <datalist id="link-label-suggestions">
                    <For each={linkLabelSuggestions()}>
                      {(suggestion) => <option value={suggestion} />}
                    </For>
                  </datalist>
                  <input
                    type="url"
                    value={linkUrl()}
                    onInput={(e) => setLinkUrl(e.currentTarget.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && linkUrl() && linkLabel()) {
                        e.preventDefault();
                        handleAddLink();
                      }
                    }}
                    placeholder="URL (https://...)"
                    style={{
                      ...inputStyle,
                      padding: tempoDesign.spacing.sm,
                    }}
                  />
                </Grid>
                <Button
                  variant="secondary"
                  onClick={handleAddLink}
                  disabled={!linkUrl().trim() || !linkLabel().trim()}
                  style={{ 'align-self': 'flex-start' }}
                >
                  <Plus size={14} />
                  Add Link
                </Button>
              </div>
            </div>

            {/* Tags Section */}
            <div>
              <div style={sectionLabelStyle}>
                <Tag size={14} />
                Tags
              </div>

              {/* Tags list */}
              <Show when={tags().length > 0}>
                <div
                  style={{
                    display: 'flex',
                    gap: tempoDesign.spacing.sm,
                    'flex-wrap': 'wrap',
                    'margin-bottom': tempoDesign.spacing.sm,
                  }}
                >
                  <For each={tags()}>
                    {(tag) => (
                      <span
                        style={{
                          display: 'inline-flex',
                          'align-items': 'center',
                          gap: tempoDesign.spacing.xs,
                          padding: `${tempoDesign.spacing.xs} ${tempoDesign.spacing.sm}`,
                          background: tempoDesign.colors.secondary,
                          'border-radius': tempoDesign.radius.full,
                          'font-size': tempoDesign.typography.sizes.xs,
                          color: tempoDesign.colors.secondaryForeground,
                        }}
                      >
                        <Tag size={12} />
                        {tag}
                        <button
                          onClick={() => handleRemoveTag(tag)}
                          style={{
                            display: 'flex',
                            'align-items': 'center',
                            background: 'none',
                            border: 'none',
                            cursor: 'pointer',
                            padding: '2px',
                            color: tempoDesign.colors.mutedForeground,
                          }}
                          aria-label={`Remove tag ${tag}`}
                        >
                          <X size={12} />
                        </button>
                      </span>
                    )}
                  </For>
                </div>
              </Show>

              {/* Add tag input with autocomplete */}
              <div style={{ display: 'flex', gap: tempoDesign.spacing.sm }}>
                <TagAutocomplete
                  value={tagInput()}
                  onInput={setTagInput}
                  onSelect={(tag) => {
                    if (!tags().includes(tag) && tags().length < 20) {
                      setTags([...tags(), tag]);
                    }
                    setTagInput('');
                  }}
                  onSubmit={handleAddTag}
                  existingTags={tags()}
                  placeholder="Add a tag..."
                />
                <Button
                  variant="secondary"
                  onClick={handleAddTag}
                  disabled={!tagInput().trim()}
                  style={{ 'flex-shrink': 0 }}
                >
                  <Plus size={14} />
                </Button>
              </div>
            </div>

            {/* Relationships Section */}
            <div>
              <div style={sectionLabelStyle}>
                <LinkIcon size={14} />
                Relationships
              </div>

              {/* Pending relationships list */}
              <Show when={pendingRelationships().length > 0}>
                <div
                  style={{
                    display: 'flex',
                    'flex-direction': 'column',
                    gap: tempoDesign.spacing.sm,
                    'margin-bottom': tempoDesign.spacing.md,
                  }}
                >
                  <For each={pendingRelationships()}>
                    {(rel) => {
                      const Icon = ENTRY_TYPE_ICONS[rel.targetEntry.type];
                      const color = ENTRY_TYPE_COLORS[rel.targetEntry.type];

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
                          <div
                            style={{
                              display: 'flex',
                              'align-items': 'center',
                              'justify-content': 'center',
                              width: '24px',
                              height: '24px',
                              'border-radius': tempoDesign.radius.sm,
                              background: `${color}15`,
                              'flex-shrink': 0,
                            }}
                          >
                            <Icon size={14} color={color} weight="duotone" />
                          </div>
                          <div
                            style={{
                              flex: 1,
                              'min-width': 0,
                              display: 'flex',
                              'align-items': 'center',
                              gap: tempoDesign.spacing.xs,
                            }}
                          >
                            <span
                              style={{
                                'font-size': tempoDesign.typography.sizes.sm,
                                color: tempoDesign.colors.foreground,
                                'white-space': 'nowrap',
                                overflow: 'hidden',
                                'text-overflow': 'ellipsis',
                              }}
                            >
                              {rel.targetEntry.name}
                            </span>
                            <span
                              style={{
                                'font-size': tempoDesign.typography.sizes.xs,
                                color: tempoDesign.colors.mutedForeground,
                                background: tempoDesign.colors.background,
                                padding: `2px ${tempoDesign.spacing.xs}`,
                                'border-radius': tempoDesign.radius.sm,
                                'flex-shrink': 0,
                              }}
                            >
                              {rel.label}
                            </span>
                            <Show when={rel.bidirectional}>
                              <ArrowsLeftRight
                                size={12}
                                color={tempoDesign.colors.primary}
                                style={{ 'flex-shrink': 0 }}
                              />
                            </Show>
                            <Show when={!rel.bidirectional}>
                              <ArrowRight
                                size={12}
                                color={tempoDesign.colors.mutedForeground}
                                style={{ 'flex-shrink': 0 }}
                              />
                            </Show>
                          </div>
                          <button
                            onClick={() => handleRemoveRelationship(rel.id)}
                            style={{
                              display: 'flex',
                              'align-items': 'center',
                              'justify-content': 'center',
                              width: '24px',
                              height: '24px',
                              background: 'transparent',
                              border: 'none',
                              'border-radius': tempoDesign.radius.sm,
                              cursor: 'pointer',
                              color: tempoDesign.colors.mutedForeground,
                            }}
                            aria-label={`Remove relationship with ${rel.targetEntry.name}`}
                          >
                            <Trash size={14} />
                          </button>
                        </div>
                      );
                    }}
                  </For>
                </div>
              </Show>

              {/* Relationship picker */}
              <div
                style={{
                  display: 'flex',
                  'flex-direction': 'column',
                  gap: tempoDesign.spacing.sm,
                }}
              >
                {/* Search input */}
                <div
                  style={{
                    display: 'flex',
                    'align-items': 'center',
                    gap: tempoDesign.spacing.sm,
                    padding: tempoDesign.spacing.sm,
                    background: tempoDesign.colors.background,
                    border: `1px solid ${tempoDesign.colors.input}`,
                    'border-radius': tempoDesign.radius.md,
                  }}
                >
                  <MagnifyingGlass
                    size={16}
                    color={tempoDesign.colors.mutedForeground}
                    style={{ 'flex-shrink': 0 }}
                  />
                  <input
                    type="text"
                    value={relationshipSearch()}
                    onInput={(e) => setRelationshipSearch(e.currentTarget.value)}
                    placeholder="Search entries to link..."
                    style={{
                      flex: 1,
                      background: 'transparent',
                      border: 'none',
                      outline: 'none',
                      'font-size': tempoDesign.typography.sizes.sm,
                      'font-family': tempoDesign.typography.fontFamily,
                      color: tempoDesign.colors.foreground,
                    }}
                  />
                </div>

                {/* Entry list */}
                <Show when={!selectedTargetEntry()}>
                  <div
                    style={{
                      'max-height': '150px',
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
                            padding: tempoDesign.spacing.md,
                            'text-align': 'center',
                            color: tempoDesign.colors.mutedForeground,
                            'font-size': tempoDesign.typography.sizes.sm,
                          }}
                        >
                          {relationshipSearch()
                            ? 'No matching entries found'
                            : 'No entries available'}
                        </div>
                      }
                    >
                      <For each={filteredEntries()}>
                        {(entry) => {
                          const Icon = ENTRY_TYPE_ICONS[entry.type];
                          const color = ENTRY_TYPE_COLORS[entry.type];

                          return (
                            <button
                              onClick={() => setSelectedTargetEntry(entry)}
                              style={{
                                display: 'flex',
                                'align-items': 'center',
                                gap: tempoDesign.spacing.sm,
                                width: '100%',
                                padding: tempoDesign.spacing.sm,
                                background: 'transparent',
                                border: 'none',
                                'border-bottom': `1px solid ${tempoDesign.colors.border}`,
                                cursor: 'pointer',
                                'text-align': 'left',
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
                                  display: 'flex',
                                  'align-items': 'center',
                                  'justify-content': 'center',
                                  width: '28px',
                                  height: '28px',
                                  'border-radius': tempoDesign.radius.sm,
                                  background: `${color}15`,
                                  'flex-shrink': 0,
                                }}
                              >
                                <Icon size={16} color={color} weight="duotone" />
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
                                      margin: `2px 0 0`,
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
                            </button>
                          );
                        }}
                      </For>
                    </Show>
                  </div>
                </Show>

                {/* Selected entry display and relationship configuration */}
                <Show when={selectedTargetEntry()}>
                  {(entry) => {
                    const Icon = ENTRY_TYPE_ICONS[entry().type];
                    const color = ENTRY_TYPE_COLORS[entry().type];

                    return (
                      <>
                        {/* Selected entry display */}
                        <div
                          style={{
                            padding: tempoDesign.spacing.sm,
                            background: `${tempoDesign.colors.primary}10`,
                            border: `1px solid ${tempoDesign.colors.primary}30`,
                            'border-radius': tempoDesign.radius.md,
                            display: 'flex',
                            'align-items': 'center',
                            gap: tempoDesign.spacing.sm,
                          }}
                        >
                          <div
                            style={{
                              display: 'flex',
                              'align-items': 'center',
                              'justify-content': 'center',
                              width: '28px',
                              height: '28px',
                              'border-radius': tempoDesign.radius.sm,
                              background: `${color}20`,
                            }}
                          >
                            <Icon size={16} color={color} weight="duotone" />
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
                                margin: `2px 0 0`,
                                'font-size': tempoDesign.typography.sizes.sm,
                                'font-weight': tempoDesign.typography.weights.medium,
                                color: tempoDesign.colors.foreground,
                              }}
                            >
                              {entry().name}
                            </p>
                          </div>
                          <button
                            onClick={() => setSelectedTargetEntry(null)}
                            style={{
                              display: 'flex',
                              'align-items': 'center',
                              'justify-content': 'center',
                              width: '24px',
                              height: '24px',
                              background: 'transparent',
                              border: 'none',
                              'border-radius': tempoDesign.radius.sm,
                              cursor: 'pointer',
                              color: tempoDesign.colors.mutedForeground,
                            }}
                            aria-label="Clear selection"
                          >
                            <X size={14} />
                          </button>
                        </div>

                        {/* Relationship type dropdown */}
                        <div>
                          <label
                            style={{
                              ...labelStyle,
                              'font-size': tempoDesign.typography.sizes.xs,
                            }}
                          >
                            Relationship Type
                          </label>
                          <Select
                            value={
                              useCustomRelationship()
                                ? 'custom'
                                : (selectedRelationship()?.label ?? '')
                            }
                            onChange={(value) => {
                              if (value === 'custom') {
                                setUseCustomRelationship(true);
                                setSelectedRelationship(null);
                              } else {
                                setUseCustomRelationship(false);
                                const rel = availableRelationships().find((r) => r.label === value);
                                if (rel) {
                                  setSelectedRelationship(rel);
                                  setRelationshipBidirectional(!rel.symmetric);
                                  setCustomReverseLabel(rel.reverseLabel);
                                }
                              }
                            }}
                            options={relationshipSelectOptions()}
                            aria-label="Relationship Type"
                          />
                        </div>

                        {/* Custom label input */}
                        <Show when={useCustomRelationship()}>
                          <div>
                            <label
                              for="custom-rel-label"
                              style={{
                                ...labelStyle,
                                'font-size': tempoDesign.typography.sizes.xs,
                              }}
                            >
                              Custom Label *
                            </label>
                            <input
                              id="custom-rel-label"
                              type="text"
                              value={customRelationshipLabel()}
                              onInput={(e) => setCustomRelationshipLabel(e.currentTarget.value)}
                              placeholder="Enter relationship label..."
                              style={{
                                ...inputStyle,
                                padding: tempoDesign.spacing.sm,
                              }}
                              maxLength={50}
                            />
                          </div>

                          {/* Bidirectional toggle */}
                          <div
                            style={{
                              display: 'flex',
                              'align-items': 'center',
                              'justify-content': 'space-between',
                              padding: tempoDesign.spacing.sm,
                              background: tempoDesign.colors.secondary,
                              'border-radius': tempoDesign.radius.md,
                            }}
                          >
                            <div
                              style={{
                                display: 'flex',
                                'align-items': 'center',
                                gap: tempoDesign.spacing.sm,
                              }}
                            >
                              <Show
                                when={relationshipBidirectional()}
                                fallback={
                                  <ArrowRight
                                    size={18}
                                    color={tempoDesign.colors.mutedForeground}
                                  />
                                }
                              >
                                <ArrowsLeftRight size={18} color={tempoDesign.colors.primary} />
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
                                    margin: `2px 0 0`,
                                    'font-size': tempoDesign.typography.sizes.xs,
                                    color: tempoDesign.colors.mutedForeground,
                                  }}
                                >
                                  {relationshipBidirectional()
                                    ? 'Both entries will show this link'
                                    : 'Only new entry will show this link'}
                                </p>
                              </div>
                            </div>
                            <button
                              onClick={() =>
                                setRelationshipBidirectional(!relationshipBidirectional())
                              }
                              style={{
                                position: 'relative',
                                width: '40px',
                                height: '22px',
                                background: relationshipBidirectional()
                                  ? tempoDesign.colors.primary
                                  : tempoDesign.colors.border,
                                'border-radius': tempoDesign.radius.full,
                                border: 'none',
                                cursor: 'pointer',
                                transition: `background ${tempoDesign.transitions.fast}`,
                                'flex-shrink': 0,
                              }}
                              role="switch"
                              aria-checked={relationshipBidirectional()}
                              aria-label="Toggle bidirectional"
                            >
                              <div
                                style={{
                                  position: 'absolute',
                                  top: '2px',
                                  left: relationshipBidirectional() ? '20px' : '2px',
                                  width: '18px',
                                  height: '18px',
                                  background: tempoDesign.colors.foreground,
                                  'border-radius': tempoDesign.radius.full,
                                  transition: `left ${tempoDesign.transitions.fast}`,
                                }}
                              />
                            </button>
                          </div>

                          {/* Reverse label input (only for custom + bidirectional) */}
                          <Show when={relationshipBidirectional()}>
                            <div>
                              <label
                                for="custom-reverse-label"
                                style={{
                                  ...labelStyle,
                                  'font-size': tempoDesign.typography.sizes.xs,
                                }}
                              >
                                Reverse Label (optional)
                              </label>
                              <input
                                id="custom-reverse-label"
                                type="text"
                                value={customReverseLabel()}
                                onInput={(e) => setCustomReverseLabel(e.currentTarget.value)}
                                placeholder={`Label when viewing from ${entry().name} (defaults to same)`}
                                style={{
                                  ...inputStyle,
                                  padding: tempoDesign.spacing.sm,
                                }}
                                maxLength={50}
                              />
                            </div>
                          </Show>
                        </Show>

                        {/* Add relationship button */}
                        <Button
                          variant="secondary"
                          onClick={handleAddRelationship}
                          disabled={
                            useCustomRelationship()
                              ? !customRelationshipLabel().trim()
                              : !selectedRelationship()
                          }
                          style={{ 'align-self': 'flex-start' }}
                        >
                          <Plus size={14} />
                          Add Relationship
                        </Button>
                      </>
                    );
                  }}
                </Show>
              </div>
            </div>

            {/* Error */}
            <Show when={error()}>
              <p
                style={{
                  margin: 0,
                  padding: tempoDesign.spacing.md,
                  background: `${tempoDesign.colors.destructive}15`,
                  border: `1px solid ${tempoDesign.colors.destructive}40`,
                  'border-radius': tempoDesign.radius.md,
                  'font-size': tempoDesign.typography.sizes.sm,
                  color: tempoDesign.colors.destructive,
                }}
              >
                {error()}
              </p>
            </Show>
          </ModalScrollContainer>

          {/* Footer */}
          <div
            style={{
              display: 'flex',
              'justify-content': 'flex-end',
              gap: tempoDesign.spacing.sm,
              padding: tempoDesign.spacing.lg,
              'border-top': `1px solid ${tempoDesign.colors.cardBorder}`,
              'flex-shrink': 0,
            }}
          >
            <Button variant="ghost" onClick={props.onClose}>
              Cancel
            </Button>
            <Button
              variant="default"
              onClick={handleSubmit}
              disabled={isSubmitting() || !name().trim()}
            >
              {isSubmitting() ? 'Creating...' : 'Create Entry'}
            </Button>
          </div>
        </div>
      </div>
    </Show>
  );
};
