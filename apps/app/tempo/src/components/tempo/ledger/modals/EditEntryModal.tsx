/**
 * Edit Entry Modal
 *
 * Modal for editing existing ledger entries.
 * Pre-populates fields with current values.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Component, Show, createSignal, For, createEffect } from 'solid-js';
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
  Warning,
  BellSlash,
} from 'phosphor-solid';
import { tempoDesign } from '../../theme/tempo-design';
import { Grid } from '@shared/ui';
import { Button } from '../../ui/button';
import { Select } from '../../ui/select';
import { NeoCheckbox } from '../../ui/neo-checkbox';
import { LedgerService } from '../services/ledger.service';
import {
  type LedgerEntry,
  type LedgerEntryType,
  type LedgerEntryStatus,
  LEDGER_ENTRY_TYPES,
  LEDGER_STATUS_CONFIG,
} from '@shared/core';
import { logger } from '@shared/auth';
import { TagAutocomplete, RecurrenceConfig, type RecurrenceValue } from '../../shared';

const log = logger.create('EditEntryModal');

export interface EditEntryModalProps {
  isOpen: boolean;
  entry: LedgerEntry;
  onClose: () => void;
  onUpdated: () => void;
  onDeleted: () => void;
}

const ENTRY_TYPES: { type: LedgerEntryType; label: string; icon: typeof User; color: string }[] = [
  { type: 'person', label: 'Person', icon: User, color: tempoDesign.colors.entryTypes.person },
  {
    type: 'organization',
    label: 'Organization',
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

const STATUS_OPTIONS: { value: LedgerEntryStatus; label: string }[] = [
  { value: 'active', label: 'Active' },
  { value: 'on-hold', label: 'On Hold' },
  { value: 'archived', label: 'Archived' },
  { value: 'completed', label: 'Completed' },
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

export const EditEntryModal: Component<EditEntryModalProps> = (props) => {
  // Core fields - will be populated from entry when modal opens
  const [entryType, setEntryType] = createSignal<LedgerEntryType>('person');
  const [name, setName] = createSignal('');
  const [description, setDescription] = createSignal('');
  const [status, setStatus] = createSignal<LedgerEntryStatus>('active');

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

  // Follow-up settings
  const [followUpDisabled, setFollowUpDisabled] = createSignal(false);

  // External links
  const [links, setLinks] = createSignal<{ id: string; url: string; label: string }[]>([]);
  const [linkUrl, setLinkUrl] = createSignal('');
  const [linkLabel, setLinkLabel] = createSignal('');
  const [linkLabelSuggestions, setLinkLabelSuggestions] = createSignal<string[]>([]);

  // Tags
  const [tags, setTags] = createSignal<string[]>([]);
  const [tagInput, setTagInput] = createSignal('');

  // State
  const [isSubmitting, setIsSubmitting] = createSignal(false);
  const [error, setError] = createSignal<string | null>(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = createSignal(false);
  const [isDeleting, setIsDeleting] = createSignal(false);

  // Load link label suggestions when modal opens
  createEffect(() => {
    if (props.isOpen) {
      LedgerService.getLinkLabels().then((labels) => {
        setLinkLabelSuggestions(labels);
      });
    }
  });

  // Reset form when entry changes or modal opens
  createEffect(() => {
    if (props.isOpen && props.entry) {
      populateFromEntry(props.entry);
    }
  });

  const populateFromEntry = (entry: LedgerEntry) => {
    // Core fields
    setEntryType(entry.type);
    setName(entry.name);
    setDescription(entry.description || '');
    setStatus(entry.status);

    // Links and tags
    setLinks(entry.links?.map((l) => ({ ...l })) || []);
    setTags([...(entry.tags || [])]);

    // Person fields
    setPersonRole(entry.personMeta?.role || '');
    setPersonEmail(entry.personMeta?.email || '');
    setPersonPhone(entry.personMeta?.phone || '');

    // Organization fields
    setOrgIndustry(entry.organizationMeta?.industry || '');
    setOrgHeadquarters(entry.organizationMeta?.headquarters || '');
    setOrgWebsite(entry.organizationMeta?.website || '');

    // Event fields
    setEventStartDate(entry.eventMeta?.startDate || '');
    setEventEndDate(entry.eventMeta?.endDate || '');
    setEventLocation(entry.eventMeta?.location || '');
    setEventIsVirtual(entry.eventMeta?.isVirtual || false);
    setEventVirtualLink(entry.eventMeta?.virtualLink || '');

    // Recurrence (cadence) fields
    setRecurrenceEnabled(!!entry.recurrence);
    setRecurrence(entry.recurrence || undefined);
    setDurationMinutes(entry.eventMeta?.durationMinutes || 30);

    // Place fields
    setPlaceAddress(entry.placeMeta?.address || '');
    setPlaceType(entry.placeMeta?.placeType || 'other');
    setPlaceIsVirtual(entry.placeMeta?.isVirtual || false);
    setPlaceVirtualLink(entry.placeMeta?.virtualLink || '');

    // Thing fields
    setThingCategory(entry.thingMeta?.category || 'other');

    // Follow-up settings
    setFollowUpDisabled(entry.followUpDisabled || false);

    // Reset UI state
    setLinkUrl('');
    setLinkLabel('');
    setTagInput('');
    setError(null);
    setShowDeleteConfirm(false);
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

  const handleUpdate = async () => {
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

      await LedgerService.updateEntry(props.entry.id, {
        type: entryType(),
        name: entryName,
        description: description().trim() || undefined,
        status: status(),
        links: links().length > 0 ? links() : undefined,
        tags: tags().length > 0 ? tags() : undefined,
        personMeta,
        organizationMeta,
        eventMeta,
        placeMeta,
        thingMeta,
        followUpDisabled: followUpDisabled() || undefined,
        recurrence: recurrenceEnabled() ? recurrence() : undefined,
      });

      log.info(`Updated ledger entry: ${entryName}`);
      props.onUpdated();
    } catch (err) {
      log.error('Failed to update entry', err);
      setError('Failed to update entry. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async () => {
    setIsDeleting(true);
    try {
      await LedgerService.deleteEntry(props.entry.id);
      log.info(`Deleted entry: ${props.entry.name}`);
      props.onDeleted();
    } catch (err) {
      log.error('Failed to delete entry', err);
      setError('Failed to delete entry. Please try again.');
    } finally {
      setIsDeleting(false);
      setShowDeleteConfirm(false);
    }
  };

  const handleKeyDown = (e: globalThis.KeyboardEvent) => {
    if (e.key === 'Escape') {
      if (showDeleteConfirm()) {
        setShowDeleteConfirm(false);
      } else {
        props.onClose();
      }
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
            overflow: 'auto',
            background: tempoDesign.colors.card,
            border: `1px solid ${tempoDesign.colors.cardBorder}`,
            'border-radius': tempoDesign.radius.xl,
            'box-shadow': tempoDesign.shadows.lg,
          }}
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-entry-title"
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
            <h2
              id="edit-entry-title"
              style={{
                margin: 0,
                'font-size': tempoDesign.typography.sizes.lg,
                'font-weight': tempoDesign.typography.weights.semibold,
                color: tempoDesign.colors.foreground,
              }}
            >
              Edit Entry
            </h2>
            <Button variant="ghost" size="icon" onClick={() => props.onClose()} aria-label="Close">
              <X size={20} />
            </Button>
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
            {/* Type Selection Grid */}
            <div>
              <label style={labelStyle}>Type</label>
              <Grid columns={3} gap="sm">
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

            {/* Status Selector */}
            <div>
              <label style={labelStyle}>Status</label>
              <Select
                value={status()}
                onChange={(value) => setStatus(value as LedgerEntryStatus)}
                options={STATUS_OPTIONS}
                aria-label="Entry status"
              />
              <div
                style={{
                  'margin-top': tempoDesign.spacing.sm,
                  display: 'flex',
                  gap: tempoDesign.spacing.sm,
                }}
              >
                <For each={STATUS_OPTIONS}>
                  {(option) => {
                    const config = LEDGER_STATUS_CONFIG[option.value];
                    const isSelected = () => status() === option.value;
                    return (
                      <button
                        onClick={() => setStatus(option.value)}
                        style={{
                          padding: `${tempoDesign.spacing.xs} ${tempoDesign.spacing.sm}`,
                          background: isSelected() ? config.bgColor : 'transparent',
                          border: `1px solid ${isSelected() ? config.color : tempoDesign.colors.input}`,
                          'border-radius': tempoDesign.radius.full,
                          'font-size': tempoDesign.typography.sizes.xs,
                          color: isSelected() ? config.color : tempoDesign.colors.mutedForeground,
                          cursor: 'pointer',
                          transition: `all ${tempoDesign.transitions.fast}`,
                        }}
                      >
                        {option.label}
                      </button>
                    );
                  }}
                </For>
              </div>
            </div>

            {/* Follow-up Settings - Only for relationship types */}
            <Show when={['person', 'organization', 'place'].includes(entryType())}>
              <div
                style={{
                  display: 'flex',
                  'align-items': 'center',
                  gap: tempoDesign.spacing.sm,
                  padding: tempoDesign.spacing.md,
                  background: followUpDisabled()
                    ? 'rgba(107, 114, 128, 0.1)'
                    : tempoDesign.colors.secondary,
                  'border-radius': tempoDesign.radius.lg,
                  border: followUpDisabled()
                    ? '1px solid rgba(107, 114, 128, 0.3)'
                    : '1px solid transparent',
                  cursor: 'pointer',
                }}
                onClick={() => setFollowUpDisabled(!followUpDisabled())}
              >
                <NeoCheckbox
                  checked={followUpDisabled()}
                  onChange={setFollowUpDisabled}
                  size="sm"
                  aria-label="No follow-up needed"
                />
                <div
                  style={{
                    display: 'flex',
                    'align-items': 'center',
                    gap: tempoDesign.spacing.sm,
                    'font-size': tempoDesign.typography.sizes.sm,
                    color: tempoDesign.colors.foreground,
                    flex: 1,
                  }}
                >
                  <BellSlash size={16} color={tempoDesign.colors.mutedForeground} />
                  <span>
                    <strong>No follow-up needed</strong>
                    <span
                      style={{ color: tempoDesign.colors.mutedForeground, 'margin-left': '6px' }}
                    >
                      (e.g., someone you work with daily)
                    </span>
                  </span>
                </div>
              </div>
            </Show>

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
                    list="link-label-suggestions-edit"
                    style={{
                      ...inputStyle,
                      padding: tempoDesign.spacing.sm,
                    }}
                    maxLength={100}
                  />
                  <datalist id="link-label-suggestions-edit">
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

            {/* Delete Confirmation */}
            <Show when={showDeleteConfirm()}>
              <div
                style={{
                  padding: tempoDesign.spacing.md,
                  background: `${tempoDesign.colors.destructive}15`,
                  border: `1px solid ${tempoDesign.colors.destructive}50`,
                  'border-radius': tempoDesign.radius.lg,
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
                  <Warning size={20} color={tempoDesign.colors.destructive} weight="duotone" />
                  <span
                    style={{
                      'font-size': tempoDesign.typography.sizes.sm,
                      'font-weight': tempoDesign.typography.weights.semibold,
                      color: tempoDesign.colors.destructive,
                    }}
                  >
                    Delete this entry?
                  </span>
                </div>
                <p
                  style={{
                    margin: `0 0 ${tempoDesign.spacing.md} 0`,
                    'font-size': tempoDesign.typography.sizes.sm,
                    color: tempoDesign.colors.mutedForeground,
                  }}
                >
                  This will permanently delete "{props.entry.name}" and all associated check-ins,
                  comments, and timeline events. This action cannot be undone.
                </p>
                <div
                  style={{
                    display: 'flex',
                    gap: tempoDesign.spacing.sm,
                    'justify-content': 'flex-end',
                  }}
                >
                  <Button
                    variant="outline"
                    onClick={handleDelete}
                    disabled={isDeleting()}
                    style={{
                      color: tempoDesign.colors.destructive,
                      'border-color': tempoDesign.colors.destructive,
                    }}
                  >
                    <Trash size={14} />
                    {isDeleting() ? 'Deleting...' : 'Delete Entry'}
                  </Button>
                </div>
              </div>
            </Show>

            {/* Error */}
            <Show when={error()}>
              <p
                style={{
                  margin: 0,
                  padding: tempoDesign.spacing.md,
                  background: `${tempoDesign.colors.destructive}15`,
                  border: `1px solid ${tempoDesign.colors.destructive}50`,
                  'border-radius': tempoDesign.radius.md,
                  'font-size': tempoDesign.typography.sizes.sm,
                  color: tempoDesign.colors.destructive,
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
              'justify-content': 'space-between',
              'align-items': 'center',
              padding: tempoDesign.spacing.lg,
              'border-top': `1px solid ${tempoDesign.colors.cardBorder}`,
            }}
          >
            {/* Delete button on the left */}
            <Show when={!showDeleteConfirm()}>
              <Button
                variant="ghost"
                onClick={() => setShowDeleteConfirm(true)}
                style={{ color: tempoDesign.colors.destructive }}
              >
                <Trash size={14} />
                Delete
              </Button>
            </Show>
            <Show when={showDeleteConfirm()}>
              <div />
            </Show>

            {/* Cancel and Save on the right */}
            <div style={{ display: 'flex', gap: tempoDesign.spacing.sm }}>
              <Button variant="ghost" onClick={props.onClose}>
                Cancel
              </Button>
              <Button
                variant="default"
                onClick={handleUpdate}
                disabled={isSubmitting() || !name().trim()}
              >
                {isSubmitting() ? 'Saving...' : 'Save Changes'}
              </Button>
            </div>
          </div>
        </div>
      </div>
    </Show>
  );
};
