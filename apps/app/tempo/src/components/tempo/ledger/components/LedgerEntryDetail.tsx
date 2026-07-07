/**
 * Ledger Entry Detail
 *
 * Full detail view for a single ledger entry with responsive two-column layout:
 * - Left column: Header, info, participants/connections, links, tasks
 * - Right column: Timeline, comments
 *
 * Features:
 * - Temporal feed with prominent Participants section for Events
 * - Responsive grid layout (two columns >768px, single column on mobile)
 * - A-grade typography hierarchy with icon headers and count badges
 * - Full accessibility support with ARIA labels and focus states
 * - Enhanced external links with platform-specific icons
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import {
  Component,
  Show,
  For,
  Switch,
  Match,
  createSignal,
  createEffect,
  createMemo,
  onMount,
  JSX,
} from 'solid-js';
import { useNavigate } from '@tanstack/solid-router';
import {
  ArrowLeft,
  PencilSimple,
  CheckCircle,
  User,
  MapPin,
  Buildings,
  CalendarBlank,
  Cube,
  Tag,
  WarningCircle,
  Globe,
  Clock,
  EnvelopeSimple,
  Phone,
  Info,
  UsersThree,
  Link as LinkIcon,
  ListBullets,
  ChatCircle,
  // Note: Grid imported from common/grid below
  LinkedinLogo,
  TwitterLogo,
  GithubLogo,
  YoutubeLogo,
  InstagramLogo,
  FacebookLogo,
  VideoCamera,
  FileText,
  Archive,
  ArrowCounterClockwise,
} from 'phosphor-solid';
import { tempoDesign } from '../../theme/tempo-design';
import { Button } from '../../ui/button';
import { EventTypeBadge, getRecurrenceDescription } from '../../shared';
import { LedgerService } from '../services/ledger.service';
import { LedgerTimeline } from './LedgerTimeline';
import { LedgerComments } from './LedgerComments';
import { LedgerLinkedEntries, type LinkedEntryData } from './LedgerLinkedEntries';
import { LedgerLinkedTasks } from './LedgerLinkedTasks';
import { LedgerCadences } from '../../cadence/LedgerCadences';
import { CheckInModal } from '../modals/CheckInModal';
import { CheckInDetailModal } from '../modals/CheckInDetailModal';
import { LinkEntryModal } from '../modals/LinkEntryModal';
import { EditEntryModal } from '../modals/EditEntryModal';
import { tempoToast } from '../../ui/toast-store';
import {
  type LedgerEntry,
  type LedgerRelation,
  type TimelineEvent,
  type LedgerComment,
  type LedgerTaskLink,
  type ExternalLink,
  type LedgerEntryType,
  type CheckInLog,
  LEDGER_STATUS_CONFIG,
  detectLinkTypeFromUrl,
} from '@shared/core';
import { logger } from '@shared/auth';
import { useOnboarding } from '../../onboarding';
import { Grid, Column } from '@shared/ui';

const log = logger.create('LedgerEntryDetail');

// =============================================================================
// TYPES
// =============================================================================

interface LedgerEntryDetailProps {
  entryId: string;
  onBack: () => void;
  onTagClick?: (tagName: string) => void;
}

// Entry type colors with full palette (from design tokens)
const ENTRY_TYPE_COLORS: Record<
  LedgerEntryType,
  { bg: string; border: string; icon: string; headerBg: string }
> = {
  person: {
    bg: tempoDesign.colors.entryTypes.personBg,
    border: tempoDesign.colors.entryTypes.person,
    icon: tempoDesign.colors.entryTypes.person,
    headerBg: `${tempoDesign.colors.entryTypes.person}25`,
  },
  organization: {
    bg: tempoDesign.colors.entryTypes.organizationBg,
    border: tempoDesign.colors.entryTypes.organization,
    icon: tempoDesign.colors.entryTypes.organization,
    headerBg: `${tempoDesign.colors.entryTypes.organization}25`,
  },
  event: {
    bg: tempoDesign.colors.entryTypes.eventBg,
    border: tempoDesign.colors.entryTypes.event,
    icon: tempoDesign.colors.entryTypes.event,
    headerBg: `${tempoDesign.colors.entryTypes.event}25`,
  },
  place: {
    bg: tempoDesign.colors.entryTypes.placeBg,
    border: tempoDesign.colors.entryTypes.place,
    icon: tempoDesign.colors.entryTypes.place,
    headerBg: `${tempoDesign.colors.entryTypes.place}25`,
  },
  thing: {
    bg: tempoDesign.colors.entryTypes.thingBg,
    border: tempoDesign.colors.entryTypes.thing,
    icon: tempoDesign.colors.entryTypes.thing,
    headerBg: `${tempoDesign.colors.entryTypes.thing}25`,
  },
};

// Focus styles for accessibility
const FOCUS_STYLES = {
  outline: `2px solid ${tempoDesign.colors.primary}`,
  'outline-offset': '2px',
};

// =============================================================================
// HELPER COMPONENTS
// =============================================================================

/** Entry type icon component */
const EntryIcon: Component<{ type: LedgerEntryType; size?: number }> = (props) => {
  return (
    <Switch
      fallback={
        <Cube size={props.size || 24} color={ENTRY_TYPE_COLORS[props.type].icon} weight="duotone" />
      }
    >
      <Match when={props.type === 'person'}>
        <User size={props.size || 24} color={ENTRY_TYPE_COLORS[props.type].icon} weight="duotone" />
      </Match>
      <Match when={props.type === 'organization'}>
        <Buildings
          size={props.size || 24}
          color={ENTRY_TYPE_COLORS[props.type].icon}
          weight="duotone"
        />
      </Match>
      <Match when={props.type === 'event'}>
        <CalendarBlank
          size={props.size || 24}
          color={ENTRY_TYPE_COLORS[props.type].icon}
          weight="duotone"
        />
      </Match>
      <Match when={props.type === 'place'}>
        <MapPin
          size={props.size || 24}
          color={ENTRY_TYPE_COLORS[props.type].icon}
          weight="duotone"
        />
      </Match>
      <Match when={props.type === 'thing'}>
        <Cube size={props.size || 24} color={ENTRY_TYPE_COLORS[props.type].icon} weight="duotone" />
      </Match>
    </Switch>
  );
};

/** Get icon component for external link based on URL detection */
const getLinkIcon = (url: string, size: number = 18) => {
  const linkType = detectLinkTypeFromUrl(url);
  const iconProps = { size, weight: 'duotone' as const };

  switch (linkType) {
    case 'linkedin':
      return <LinkedinLogo {...iconProps} color="#0A66C2" />;
    case 'twitter':
      return <TwitterLogo {...iconProps} color="#1DA1F2" />;
    case 'github':
      return <GithubLogo {...iconProps} color="#FAFAFA" />;
    case 'youtube':
      return <YoutubeLogo {...iconProps} color="#FF0000" />;
    case 'instagram':
      return <InstagramLogo {...iconProps} color="#E4405F" />;
    case 'facebook':
      return <FacebookLogo {...iconProps} color="#1877F2" />;
    case 'video':
      return <VideoCamera {...iconProps} color="#10B981" />;
    case 'document':
      return <FileText {...iconProps} color="#F59E0B" />;
    case 'maps':
      return <MapPin {...iconProps} color="#10B981" />;
    case 'chat':
      return <ChatCircle {...iconProps} color="#5E6AD2" />;
    case 'email':
      return <EnvelopeSimple {...iconProps} color="#3B82F6" />;
    case 'phone':
      return <Phone {...iconProps} color="#10B981" />;
    default:
      return <Globe {...iconProps} color={tempoDesign.colors.primary} />;
  }
};

// =============================================================================
// SECTION COMPONENT WITH ICON SUPPORT
// =============================================================================

/** Section header icon - renders appropriate icon based on type */
const SectionIcon: Component<{
  type: 'info' | 'users' | 'link' | 'tasks' | 'clock' | 'chat' | 'globe';
  color: string;
}> = (props) => {
  return (
    <Switch>
      <Match when={props.type === 'info'}>
        <Info size={16} color={props.color} weight="duotone" />
      </Match>
      <Match when={props.type === 'users'}>
        <UsersThree size={16} color={props.color} weight="duotone" />
      </Match>
      <Match when={props.type === 'link'}>
        <LinkIcon size={16} color={props.color} weight="duotone" />
      </Match>
      <Match when={props.type === 'tasks'}>
        <ListBullets size={16} color={props.color} weight="duotone" />
      </Match>
      <Match when={props.type === 'clock'}>
        <Clock size={16} color={props.color} weight="duotone" />
      </Match>
      <Match when={props.type === 'chat'}>
        <ChatCircle size={16} color={props.color} weight="duotone" />
      </Match>
      <Match when={props.type === 'globe'}>
        <Globe size={16} color={props.color} weight="duotone" />
      </Match>
    </Switch>
  );
};

interface SectionProps {
  title: string;
  iconType?: 'info' | 'users' | 'link' | 'tasks' | 'clock' | 'chat' | 'globe';
  count?: number;
  accent?: string;
  isPrimary?: boolean;
  id?: string;
  dataOnboardingId?: string;
  children: JSX.Element;
}

const Section: Component<SectionProps> = (props) => {
  const sectionId = () => props.id || `section-${props.title.toLowerCase().replace(/\s+/g, '-')}`;
  const headerId = () => `${sectionId()}-header`;

  return (
    <section
      role="region"
      aria-labelledby={headerId()}
      data-onboarding-id={props.dataOnboardingId}
      style={{
        padding: tempoDesign.spacing.md,
        background: tempoDesign.colors.card,
        border: `1px solid ${tempoDesign.colors.cardBorder}`,
        'border-radius': tempoDesign.radius.lg,
        overflow: 'hidden',
      }}
    >
      {/* Section Header */}
      <div
        style={{
          display: 'flex',
          'align-items': 'center',
          gap: tempoDesign.spacing.sm,
          'margin-bottom': tempoDesign.spacing.lg,
          padding: props.accent ? tempoDesign.spacing.md : '0',
          'margin-left': props.accent ? `-${tempoDesign.spacing.md}` : '0',
          'margin-right': props.accent ? `-${tempoDesign.spacing.md}` : '0',
          'margin-top': props.accent ? `-${tempoDesign.spacing.md}` : '0',
          background: props.accent || 'transparent',
          'border-radius': props.accent
            ? `${tempoDesign.radius.lg} ${tempoDesign.radius.lg} 0 0`
            : '0',
        }}
      >
        <Show when={props.iconType}>
          <SectionIcon
            type={props.iconType!}
            color={props.isPrimary ? tempoDesign.colors.primary : tempoDesign.colors.foreground}
          />
        </Show>

        <h2
          id={headerId()}
          style={{
            margin: 0,
            'font-size': tempoDesign.typography.sizes.xs,
            'font-weight': tempoDesign.typography.weights.semibold,
            color: props.isPrimary
              ? tempoDesign.colors.foreground
              : tempoDesign.colors.mutedForeground,
            'text-transform': 'uppercase',
            'letter-spacing': '0.05em',
            flex: 1,
          }}
        >
          {props.title}
        </h2>

        <Show when={props.count !== undefined}>
          <span
            style={{
              display: 'inline-flex',
              'align-items': 'center',
              'justify-content': 'center',
              'min-width': '20px',
              height: '20px',
              padding: '0 6px',
              background: props.isPrimary
                ? tempoDesign.colors.primary
                : tempoDesign.colors.secondary,
              color: props.isPrimary
                ? tempoDesign.colors.primaryForeground
                : tempoDesign.colors.foreground,
              'font-size': tempoDesign.typography.sizes.xs,
              'font-weight': tempoDesign.typography.weights.medium,
              'border-radius': tempoDesign.radius.full,
            }}
          >
            {props.count}
          </span>
        </Show>
      </div>

      {props.children}
    </section>
  );
};

// =============================================================================
// EXTERNAL LINKS SECTION
// =============================================================================

const ExternalLinksSection: Component<{ links: ExternalLink[] }> = (props) => {
  return (
    <div style={{ display: 'flex', 'flex-direction': 'column', gap: tempoDesign.spacing.sm }}>
      <For each={props.links}>
        {(link) => (
          <a
            href={link.url}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`${link.label} - opens in new tab`}
            style={{
              display: 'flex',
              'align-items': 'center',
              gap: tempoDesign.spacing.md,
              padding: tempoDesign.spacing.md,
              background: tempoDesign.colors.secondary,
              'border-radius': tempoDesign.radius.md,
              'text-decoration': 'none',
              color: tempoDesign.colors.foreground,
              transition: `all ${tempoDesign.transitions.fast}`,
              border: '2px solid transparent',
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.background = tempoDesign.colors.secondaryHover;
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.background = tempoDesign.colors.secondary;
            }}
            onFocus={(e) => {
              Object.assign(e.currentTarget.style, FOCUS_STYLES);
            }}
            onBlur={(e) => {
              e.currentTarget.style.outline = 'none';
            }}
          >
            {getLinkIcon(link.url)}
            <div style={{ flex: 1, 'min-width': 0 }}>
              <p
                style={{
                  margin: 0,
                  'font-size': tempoDesign.typography.sizes.sm,
                  'font-weight': tempoDesign.typography.weights.medium,
                  overflow: 'hidden',
                  'text-overflow': 'ellipsis',
                  'white-space': 'nowrap',
                }}
              >
                {link.label}
              </p>
              <p
                style={{
                  margin: 0,
                  'font-size': tempoDesign.typography.sizes.xs,
                  color: tempoDesign.colors.mutedForeground,
                  overflow: 'hidden',
                  'text-overflow': 'ellipsis',
                  'white-space': 'nowrap',
                }}
              >
                {link.url}
              </p>
            </div>
          </a>
        )}
      </For>
    </div>
  );
};

// =============================================================================
// PARTICIPANTS SECTION (For Events)
// =============================================================================

interface ParticipantGroupProps {
  type: LedgerEntryType;
  entries: LinkedEntryData[];
  onNavigate: (id: string) => void;
}

const ParticipantGroup: Component<ParticipantGroupProps> = (props) => {
  const typeColor = () => ENTRY_TYPE_COLORS[props.type];
  const typeLabel = () => {
    switch (props.type) {
      case 'person':
        return 'People';
      case 'organization':
        return 'Organizations';
      case 'place':
        return 'Places';
      default:
        return props.type.charAt(0).toUpperCase() + props.type.slice(1);
    }
  };

  return (
    <Show when={props.entries.length > 0}>
      <div style={{ 'margin-bottom': tempoDesign.spacing.md }}>
        {/* Type Header */}
        <h3
          style={{
            margin: 0,
            'margin-bottom': tempoDesign.spacing.sm,
            'font-size': tempoDesign.typography.sizes.xs,
            'font-weight': tempoDesign.typography.weights.medium,
            color: typeColor().icon,
            'text-transform': 'uppercase',
            'letter-spacing': '0.05em',
            display: 'flex',
            'align-items': 'center',
            gap: tempoDesign.spacing.xs,
          }}
        >
          <EntryIcon type={props.type} size={14} />
          {typeLabel()} ({props.entries.length})
        </h3>

        {/* Participants Grid */}
        <Grid autoFill="200px" gap="sm">
          <For each={props.entries}>
            {(item) => (
              <button
                onClick={() => props.onNavigate(item.entry.id)}
                aria-label={`View ${item.entry.name}`}
                style={{
                  display: 'flex',
                  'align-items': 'center',
                  gap: tempoDesign.spacing.sm,
                  padding: tempoDesign.spacing.sm,
                  background: tempoDesign.colors.secondary,
                  border: 'none',
                  'border-radius': tempoDesign.radius.md,
                  cursor: 'pointer',
                  'text-align': 'left',
                  transition: `all ${tempoDesign.transitions.fast}`,
                  'min-width': 0,
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.background = tempoDesign.colors.secondaryHover;
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.background = tempoDesign.colors.secondary;
                }}
                onFocus={(e) => {
                  Object.assign(e.currentTarget.style, FOCUS_STYLES);
                }}
                onBlur={(e) => {
                  e.currentTarget.style.outline = 'none';
                }}
              >
                {/* Avatar/Icon */}
                <div
                  style={{
                    width: '28px',
                    height: '28px',
                    display: 'flex',
                    'align-items': 'center',
                    'justify-content': 'center',
                    background: typeColor().bg,
                    'border-radius': tempoDesign.radius.sm,
                    'flex-shrink': 0,
                  }}
                >
                  <EntryIcon type={props.type} size={14} />
                </div>

                {/* Name and Label */}
                <div style={{ 'min-width': 0, flex: 1 }}>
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
                  <p
                    style={{
                      margin: 0,
                      'font-size': tempoDesign.typography.sizes.xs,
                      color: tempoDesign.colors.primary,
                      overflow: 'hidden',
                      'text-overflow': 'ellipsis',
                      'white-space': 'nowrap',
                    }}
                  >
                    {item.labelFromCurrent}
                  </p>
                </div>
              </button>
            )}
          </For>
        </Grid>
      </div>
    </Show>
  );
};

// =============================================================================
// MAIN COMPONENT
// =============================================================================

export const LedgerEntryDetail: Component<LedgerEntryDetailProps> = (props) => {
  const navigate = useNavigate();
  const onboarding = useOnboarding();

  // Trigger entry detail walkthrough on mount
  onMount(() => {
    onboarding?.triggerSubViewWalkthrough('entry-detail');
  });

  // State
  const [entry, setEntry] = createSignal<LedgerEntry | null>(null);
  const [relations, setRelations] = createSignal<LedgerRelation[]>([]);
  const [events, setEvents] = createSignal<TimelineEvent[]>([]);
  const [comments, setComments] = createSignal<LedgerComment[]>([]);
  const [taskLinks, setTaskLinks] = createSignal<LedgerTaskLink[]>([]);
  const [isLoading, setIsLoading] = createSignal(true);
  const [error, setError] = createSignal<string | null>(null);
  const [showCheckInModal, setShowCheckInModal] = createSignal(false);
  const [showCheckInDetailModal, setShowCheckInDetailModal] = createSignal(false);
  const [selectedCheckIn, setSelectedCheckIn] = createSignal<CheckInLog | null>(null);
  const [showLinkModal, setShowLinkModal] = createSignal(false);
  const [showEditModal, setShowEditModal] = createSignal(false);

  // Load data when entryId changes
  const loadEntryData = async (entryId: string) => {
    setIsLoading(true);
    setError(null);

    try {
      const [entryData, relationsData, eventsData, commentsData, taskLinksData] = await Promise.all(
        [
          LedgerService.getEntryById(entryId),
          LedgerService.getRelationsForEntry(entryId),
          LedgerService.getTimelineForEntry(entryId),
          LedgerService.getCommentsForEntry(entryId),
          LedgerService.getTaskLinksForEntry(entryId),
        ]
      );

      if (!entryData) {
        setError('Entry not found');
        setEntry(null);
        return;
      }

      setEntry(entryData);
      setRelations(relationsData);
      setEvents(eventsData);
      setComments(commentsData);
      setTaskLinks(taskLinksData);

      // Record that this entry was accessed (for usage tracking / heat map sorting)
      // This is fire-and-forget - we don't need to wait for it
      void LedgerService.recordAccess(entryId);
    } catch (err) {
      log.error('Failed to load entry details', err);
      setError('Failed to load entry details');
    } finally {
      setIsLoading(false);
    }
  };

  createEffect(() => {
    const entryId = props.entryId;
    if (!entryId) return;
    void loadEntryData(entryId);
  });

  // Async-loaded linked entries
  const [linkedEntries, setLinkedEntries] = createSignal<LinkedEntryData[]>([]);

  // Load linked entries when entry/relations change
  const loadLinkedEntries = async (
    currentEntry: LedgerEntry,
    currentRelations: LedgerRelation[]
  ) => {
    if (currentRelations.length === 0) {
      setLinkedEntries([]);
      return;
    }

    const loadedEntries: LinkedEntryData[] = [];

    for (const relation of currentRelations) {
      const isSource = relation.sourceId === currentEntry.id;
      const relatedEntryId = isSource ? relation.targetId : relation.sourceId;

      const relatedEntry = await LedgerService.getEntryById(relatedEntryId);
      if (relatedEntry) {
        loadedEntries.push({
          entry: relatedEntry,
          relation,
          labelFromCurrent: isSource
            ? relation.sourceToTargetLabel
            : (relation.targetToSourceLabel ?? relation.sourceToTargetLabel),
          labelToCurrent: isSource
            ? (relation.targetToSourceLabel ?? null)
            : relation.sourceToTargetLabel,
        });
      }
    }

    setLinkedEntries(loadedEntries);
  };

  createEffect(() => {
    const currentEntry = entry();
    const currentRelations = relations();
    if (!currentEntry) {
      setLinkedEntries([]);
      return;
    }
    void loadLinkedEntries(currentEntry, currentRelations);
  });

  // Group linked entries by type (for events participants section)
  const linkedEntriesByType = createMemo(() => {
    const all = linkedEntries();
    return {
      person: all.filter((e) => e.entry.type === 'person'),
      organization: all.filter((e) => e.entry.type === 'organization'),
      place: all.filter((e) => e.entry.type === 'place'),
      event: all.filter((e) => e.entry.type === 'event'),
      thing: all.filter((e) => e.entry.type === 'thing'),
    };
  });

  // Check-in status
  const checkInStatus = createMemo(() => {
    const currentEntry = entry();
    if (!currentEntry || !currentEntry.nextCheckIn) return null;

    const today = new Date().toISOString().split('T')[0];
    const nextCheckIn = currentEntry.nextCheckIn;

    if (nextCheckIn < today) {
      return 'overdue';
    } else if (nextCheckIn === today) {
      return 'due';
    }
    return null;
  });

  // Refresh data
  const refreshData = async () => {
    const entryId = props.entryId;
    if (!entryId) return;

    try {
      const [relationsData, eventsData, commentsData, taskLinksData] = await Promise.all([
        LedgerService.getRelationsForEntry(entryId),
        LedgerService.getTimelineForEntry(entryId),
        LedgerService.getCommentsForEntry(entryId),
        LedgerService.getTaskLinksForEntry(entryId),
      ]);

      setRelations(relationsData);
      setEvents(eventsData);
      setComments(commentsData);
      setTaskLinks(taskLinksData);
    } catch (err) {
      log.error('Failed to refresh data', err);
    }
  };

  // Handle check-in click
  const handleCheckIn = () => {
    setShowCheckInModal(true);
  };

  // Handle edit click
  const handleEdit = () => {
    setShowEditModal(true);
  };

  // Handle add link click
  const handleAddLink = () => {
    setShowLinkModal(true);
  };

  // Navigate to entry
  const handleNavigateToEntry = (entryId: string) => {
    navigate({ to: `/tempo/ledger/${entryId}` });
  };

  // Handle check-in timeline click
  const handleCheckInTimelineClick = async (checkInId: string) => {
    try {
      const checkIn = await LedgerService.getCheckInById(checkInId);
      if (checkIn) {
        setSelectedCheckIn(checkIn);
        setShowCheckInDetailModal(true);
      }
    } catch (err) {
      log.error('Failed to load check-in details', err);
    }
  };

  // Handle entry click from timeline (for mentions, links)
  const handleTimelineEntryClick = (entryId: string) => {
    navigate({ to: `/tempo/ledger/${entryId}` });
  };

  // Handle modal completion
  const handleCheckInCompleted = async () => {
    setShowCheckInModal(false);
    await loadEntryData(props.entryId);
  };

  const handleLinkCreated = async () => {
    setShowLinkModal(false);
    await refreshData();
  };

  const handleEntryUpdated = async () => {
    setShowEditModal(false);
    tempoToast.success('Entry updated successfully');
    await loadEntryData(props.entryId);
  };

  const handleEntryDeleted = () => {
    setShowEditModal(false);
    tempoToast.success('Entry deleted');
    props.onBack();
  };

  // Handle archive entry
  const handleArchive = async () => {
    const currentEntry = entry();
    if (!currentEntry) return;

    try {
      await LedgerService.archiveEntry(currentEntry.id);
      tempoToast.success('Entry archived');
      await loadEntryData(props.entryId);
    } catch (err) {
      log.error('Failed to archive entry', err);
      tempoToast.error('Failed to archive entry');
    }
  };

  // Handle restore entry from archive
  const handleRestore = async () => {
    const currentEntry = entry();
    if (!currentEntry) return;

    try {
      await LedgerService.restoreEntry(currentEntry.id);
      tempoToast.success('Entry restored');
      await loadEntryData(props.entryId);
    } catch (err) {
      log.error('Failed to restore entry', err);
      tempoToast.error('Failed to restore entry');
    }
  };

  // Check if entry has any info content
  const hasInfoContent = createMemo(() => {
    const e = entry();
    if (!e) return false;
    return !!(
      e.description ||
      e.recurrence ||
      (e.tags && e.tags.length > 0) ||
      (e.type === 'person' && e.personMeta) ||
      (e.type === 'event' && e.eventMeta)
    );
  });

  return (
    <div
      style={{
        display: 'flex',
        'flex-direction': 'column',
        gap: tempoDesign.spacing.lg,
        'max-width': '100%',
      }}
    >
      {/* Loading State */}
      <Show when={isLoading()}>
        <div
          style={{
            display: 'flex',
            'flex-direction': 'column',
            gap: tempoDesign.spacing.lg,
            padding: tempoDesign.spacing.xl,
          }}
          aria-busy="true"
          aria-label="Loading entry details"
        >
          <div
            style={{
              height: '60px',
              background: tempoDesign.colors.secondary,
              'border-radius': tempoDesign.radius.lg,
              animation: 'pulse 2s infinite',
            }}
          />
          <div
            style={{
              height: '120px',
              background: tempoDesign.colors.secondary,
              'border-radius': tempoDesign.radius.lg,
              animation: 'pulse 2s infinite',
            }}
          />
          <div
            style={{
              height: '200px',
              background: tempoDesign.colors.secondary,
              'border-radius': tempoDesign.radius.lg,
              animation: 'pulse 2s infinite',
            }}
          />
        </div>
      </Show>

      {/* Error State */}
      <Show when={!isLoading() && error()}>
        <div
          role="alert"
          style={{
            display: 'flex',
            'flex-direction': 'column',
            'align-items': 'center',
            gap: tempoDesign.spacing.lg,
            padding: tempoDesign.spacing['3xl'],
            'text-align': 'center',
          }}
        >
          <WarningCircle size={48} color={tempoDesign.colors.destructive} weight="duotone" />
          <div>
            <p
              style={{
                margin: 0,
                'font-size': tempoDesign.typography.sizes.lg,
                'font-weight': tempoDesign.typography.weights.semibold,
                color: tempoDesign.colors.foreground,
                'margin-bottom': tempoDesign.spacing.sm,
              }}
            >
              {error() === 'Entry not found' ? 'Entry Not Found' : 'Something Went Wrong'}
            </p>
            <p
              style={{
                margin: 0,
                'font-size': tempoDesign.typography.sizes.sm,
                color: tempoDesign.colors.mutedForeground,
              }}
            >
              {error() === 'Entry not found'
                ? 'The entry you are looking for does not exist or has been deleted.'
                : 'Failed to load entry details. Please try again.'}
            </p>
          </div>
          <div style={{ display: 'flex', gap: tempoDesign.spacing.md }}>
            <Button variant="outline" onClick={props.onBack} aria-label="Go back to previous page">
              <ArrowLeft size={16} />
              Go Back
            </Button>
            <Show when={error() !== 'Entry not found'}>
              <Button
                variant="default"
                onClick={() => {
                  void loadEntryData(props.entryId);
                }}
                aria-label="Retry loading entry"
              >
                Retry
              </Button>
            </Show>
          </div>
        </div>
      </Show>

      {/* Main Content */}
      <Show when={!isLoading() && !error() && entry()}>
        {/* Header */}
        <header
          data-onboarding-id="tempo-entry-detail-header"
          style={{
            display: 'flex',
            'align-items': 'flex-start',
            gap: tempoDesign.spacing.md,
            padding: tempoDesign.spacing.md,
            background: tempoDesign.colors.card,
            border: `1px solid ${tempoDesign.colors.cardBorder}`,
            'border-radius': tempoDesign.radius.lg,
          }}
        >
          {/* Back Button */}
          <Button
            variant="ghost"
            size="icon"
            onClick={props.onBack}
            aria-label="Go back to ledger list"
          >
            <ArrowLeft size={20} />
          </Button>

          {/* Entry Icon */}
          <div
            style={{
              width: '48px',
              height: '48px',
              display: 'flex',
              'align-items': 'center',
              'justify-content': 'center',
              background: ENTRY_TYPE_COLORS[entry()!.type].bg,
              border: `1px solid ${ENTRY_TYPE_COLORS[entry()!.type].border}`,
              'border-radius': tempoDesign.radius.lg,
              'flex-shrink': 0,
            }}
          >
            <EntryIcon type={entry()!.type} size={24} />
          </div>

          {/* Name and Status */}
          <div style={{ flex: 1, 'min-width': 0 }}>
            <h1
              style={{
                margin: 0,
                'font-size': tempoDesign.typography.sizes['2xl'],
                'font-weight': tempoDesign.typography.weights.bold,
                color: tempoDesign.colors.foreground,
                'line-height': tempoDesign.typography.lineHeights.tight,
                'word-break': 'break-word',
              }}
            >
              {entry()!.name}
            </h1>
            <div
              style={{
                display: 'flex',
                'align-items': 'center',
                gap: tempoDesign.spacing.sm,
                'margin-top': tempoDesign.spacing.xs,
                'flex-wrap': 'wrap',
              }}
            >
              {/* Status Badge */}
              <span
                style={{
                  display: 'inline-flex',
                  'align-items': 'center',
                  padding: '2px 10px',
                  'border-radius': tempoDesign.radius.full,
                  'font-size': tempoDesign.typography.sizes.xs,
                  'font-weight': tempoDesign.typography.weights.medium,
                  background: LEDGER_STATUS_CONFIG[entry()!.status].bgColor,
                  color: LEDGER_STATUS_CONFIG[entry()!.status].color,
                }}
              >
                {LEDGER_STATUS_CONFIG[entry()!.status].label}
              </span>

              {/* Next Check-in */}
              <Show when={entry()!.nextCheckIn}>
                <span
                  style={{
                    display: 'inline-flex',
                    'align-items': 'center',
                    gap: tempoDesign.spacing.xs,
                    'font-size': tempoDesign.typography.sizes.xs,
                    color: tempoDesign.colors.mutedForeground,
                  }}
                >
                  <Clock size={12} />
                  Next: {entry()!.nextCheckIn}
                </span>
              </Show>
            </div>
          </div>

          {/* Action Buttons */}
          <div style={{ display: 'flex', gap: tempoDesign.spacing.xs, 'flex-shrink': 0 }}>
            <Show when={entry()!.recurrence && entry()!.status !== 'archived'}>
              <Button
                variant="outline"
                size="sm"
                onClick={handleCheckIn}
                aria-label="Log check-in for this entry"
              >
                <CheckCircle size={16} />
                Check In
              </Button>
            </Show>
            {/* Archive/Restore Button */}
            <Show
              when={entry()!.status === 'archived'}
              fallback={
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={handleArchive}
                  aria-label="Archive this entry"
                  title="Archive"
                >
                  <Archive size={20} />
                </Button>
              }
            >
              <Button
                variant="outline"
                size="sm"
                onClick={handleRestore}
                aria-label="Restore this entry from archive"
                style={{
                  color: tempoDesign.colors.primary,
                  'border-color': tempoDesign.colors.primary,
                }}
              >
                <ArrowCounterClockwise size={16} />
                Restore
              </Button>
            </Show>
            <Button variant="ghost" size="icon" onClick={handleEdit} aria-label="Edit this entry">
              <PencilSimple size={20} />
            </Button>
          </div>
        </header>

        {/* Archived Banner */}
        <Show when={entry()!.status === 'archived'}>
          <div
            role="status"
            style={{
              display: 'flex',
              'align-items': 'center',
              'justify-content': 'space-between',
              gap: tempoDesign.spacing.md,
              padding: tempoDesign.spacing.lg,
              background: tempoDesign.colors.secondary,
              border: `1px solid ${tempoDesign.colors.border}`,
              'border-radius': tempoDesign.radius.lg,
            }}
          >
            <div
              style={{
                display: 'flex',
                'align-items': 'center',
                gap: tempoDesign.spacing.md,
              }}
            >
              <Archive size={24} color={tempoDesign.colors.mutedForeground} weight="duotone" />
              <div>
                <p
                  style={{
                    margin: 0,
                    'font-size': tempoDesign.typography.sizes.sm,
                    'font-weight': tempoDesign.typography.weights.semibold,
                    color: tempoDesign.colors.mutedForeground,
                  }}
                >
                  This entry is archived
                </p>
                <p
                  style={{
                    margin: 0,
                    'font-size': tempoDesign.typography.sizes.xs,
                    color: tempoDesign.colors.mutedForeground,
                    'margin-top': '2px',
                  }}
                >
                  Archived entries are hidden from the main list by default
                </p>
              </div>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={handleRestore}
              aria-label="Restore this entry from archive"
            >
              <ArrowCounterClockwise size={16} />
              Restore
            </Button>
          </div>
        </Show>

        {/* Check-In Banner */}
        <Show when={checkInStatus()}>
          <div
            role="alert"
            style={{
              display: 'flex',
              'align-items': 'center',
              'justify-content': 'space-between',
              gap: tempoDesign.spacing.md,
              padding: tempoDesign.spacing.lg,
              background:
                checkInStatus() === 'overdue'
                  ? `${tempoDesign.colors.destructive}25`
                  : tempoDesign.colors.warningBg,
              border: `1px solid ${checkInStatus() === 'overdue' ? tempoDesign.colors.destructive : tempoDesign.colors.warning}`,
              'border-radius': tempoDesign.radius.lg,
            }}
          >
            <div
              style={{
                display: 'flex',
                'align-items': 'center',
                gap: tempoDesign.spacing.md,
              }}
            >
              <CheckCircle
                size={24}
                color={
                  checkInStatus() === 'overdue'
                    ? tempoDesign.colors.destructive
                    : tempoDesign.colors.warning
                }
                weight="duotone"
              />
              <div>
                <p
                  style={{
                    margin: 0,
                    'font-size': tempoDesign.typography.sizes.sm,
                    'font-weight': tempoDesign.typography.weights.semibold,
                    color:
                      checkInStatus() === 'overdue'
                        ? tempoDesign.colors.destructive
                        : tempoDesign.colors.warning,
                  }}
                >
                  {checkInStatus() === 'overdue' ? 'Check-in Overdue' : 'Check-in Due Today'}
                </p>
                <p
                  style={{
                    margin: 0,
                    'font-size': tempoDesign.typography.sizes.xs,
                    color: tempoDesign.colors.mutedForeground,
                    'margin-top': '2px',
                  }}
                >
                  Scheduled for {entry()!.nextCheckIn}
                </p>
              </div>
            </div>
            <Button
              variant={checkInStatus() === 'overdue' ? 'default' : 'outline'}
              size="sm"
              onClick={handleCheckIn}
              aria-label="Log check-in now"
              style={
                checkInStatus() === 'overdue'
                  ? { background: tempoDesign.colors.destructive }
                  : {
                      'border-color': tempoDesign.colors.warning,
                      color: tempoDesign.colors.warning,
                    }
              }
            >
              Check In
            </Button>
          </div>
        </Show>

        {/* Two-Column Layout */}
        <Grid columns={1} columnsMd={2} gap="lg">
          {/* Left Column */}
          <Column gap="lg">
            {/* About Section */}
            <Show when={hasInfoContent()}>
              <Section title="About" iconType="info" dataOnboardingId="tempo-entry-detail-about">
                <div
                  style={{
                    display: 'flex',
                    'flex-direction': 'column',
                    gap: tempoDesign.spacing.lg,
                  }}
                >
                  {/* Description */}
                  <Show when={entry()!.description}>
                    <div>
                      <p
                        style={{
                          margin: 0,
                          'font-size': tempoDesign.typography.sizes.base,
                          color: tempoDesign.colors.foreground,
                          'line-height': tempoDesign.typography.lineHeights.relaxed,
                          'white-space': 'pre-wrap',
                          'word-break': 'break-word',
                        }}
                      >
                        {entry()!.description}
                      </p>
                    </div>
                  </Show>

                  {/* Type-Specific Metadata: Person */}
                  <Show when={entry()!.type === 'person' && entry()!.personMeta}>
                    <div
                      style={{
                        display: 'flex',
                        'flex-direction': 'column',
                        gap: tempoDesign.spacing.sm,
                      }}
                    >
                      <Show when={entry()!.personMeta?.role}>
                        <div
                          style={{
                            display: 'flex',
                            'align-items': 'center',
                            gap: tempoDesign.spacing.sm,
                          }}
                        >
                          <span
                            style={{
                              'font-size': tempoDesign.typography.sizes.xs,
                              color: tempoDesign.colors.mutedForeground,
                              'text-transform': 'uppercase',
                              'letter-spacing': '0.05em',
                              'min-width': '48px',
                            }}
                          >
                            Role
                          </span>
                          <span
                            style={{
                              'font-size': tempoDesign.typography.sizes.sm,
                              color: tempoDesign.colors.foreground,
                            }}
                          >
                            {entry()!.personMeta!.role}
                          </span>
                        </div>
                      </Show>
                      <Show when={entry()!.personMeta?.email}>
                        <a
                          href={`mailto:${entry()!.personMeta!.email}`}
                          style={{
                            display: 'flex',
                            'align-items': 'center',
                            gap: tempoDesign.spacing.sm,
                            'text-decoration': 'none',
                            color: tempoDesign.colors.primary,
                          }}
                          aria-label={`Send email to ${entry()!.personMeta!.email}`}
                        >
                          <EnvelopeSimple size={14} />
                          <span style={{ 'font-size': tempoDesign.typography.sizes.sm }}>
                            {entry()!.personMeta!.email}
                          </span>
                        </a>
                      </Show>
                      <Show when={entry()!.personMeta?.phone}>
                        <a
                          href={`tel:${entry()!.personMeta!.phone}`}
                          style={{
                            display: 'flex',
                            'align-items': 'center',
                            gap: tempoDesign.spacing.sm,
                            'text-decoration': 'none',
                            color: tempoDesign.colors.primary,
                          }}
                          aria-label={`Call ${entry()!.personMeta!.phone}`}
                        >
                          <Phone size={14} />
                          <span style={{ 'font-size': tempoDesign.typography.sizes.sm }}>
                            {entry()!.personMeta!.phone}
                          </span>
                        </a>
                      </Show>
                    </div>
                  </Show>

                  {/* Type-Specific Metadata: Event */}
                  <Show when={entry()!.type === 'event' && entry()!.eventMeta}>
                    <div
                      style={{
                        display: 'flex',
                        'flex-direction': 'column',
                        gap: tempoDesign.spacing.sm,
                      }}
                    >
                      <Show when={entry()!.eventMeta?.startDate}>
                        <div
                          style={{
                            display: 'flex',
                            'align-items': 'center',
                            gap: tempoDesign.spacing.sm,
                          }}
                        >
                          <Clock size={14} color={tempoDesign.colors.mutedForeground} />
                          <span
                            style={{
                              'font-size': tempoDesign.typography.sizes.sm,
                              color: tempoDesign.colors.foreground,
                            }}
                          >
                            {new Date(entry()!.eventMeta!.startDate!).toLocaleString()}
                          </span>
                        </div>
                      </Show>
                      <Show when={entry()!.eventMeta?.location}>
                        <div
                          style={{
                            display: 'flex',
                            'align-items': 'center',
                            gap: tempoDesign.spacing.sm,
                          }}
                        >
                          <MapPin size={14} color={tempoDesign.colors.mutedForeground} />
                          <span
                            style={{
                              'font-size': tempoDesign.typography.sizes.sm,
                              color: tempoDesign.colors.foreground,
                            }}
                          >
                            {entry()!.eventMeta!.location}
                          </span>
                        </div>
                      </Show>
                    </div>
                  </Show>

                  {/* Event type badge and recurrence details */}
                  <Show when={entry()!.type === 'event'}>
                    <div
                      style={{
                        display: 'flex',
                        'align-items': 'center',
                        gap: tempoDesign.spacing.md,
                        'flex-wrap': 'wrap',
                      }}
                    >
                      <EventTypeBadge entry={entry()!} size="md" showLabel />
                      <Show when={entry()!.recurrence}>
                        <span
                          style={{
                            'font-size': tempoDesign.typography.sizes.sm,
                            color: tempoDesign.colors.mutedForeground,
                          }}
                        >
                          {getRecurrenceDescription(entry()!.recurrence)}
                        </span>
                      </Show>
                    </div>
                  </Show>

                  {/* Tags */}
                  <Show when={entry()!.tags && entry()!.tags!.length > 0}>
                    <div>
                      <div
                        style={{
                          display: 'flex',
                          'align-items': 'center',
                          gap: tempoDesign.spacing.sm,
                          'margin-bottom': tempoDesign.spacing.sm,
                        }}
                      >
                        <Tag size={12} color={tempoDesign.colors.mutedForeground} />
                        <span
                          style={{
                            'font-size': tempoDesign.typography.sizes.xs,
                            color: tempoDesign.colors.mutedForeground,
                            'text-transform': 'uppercase',
                            'letter-spacing': '0.05em',
                          }}
                        >
                          Tags
                        </span>
                      </div>
                      <div
                        style={{
                          display: 'flex',
                          'flex-wrap': 'wrap',
                          gap: tempoDesign.spacing.sm,
                        }}
                      >
                        <For each={entry()!.tags}>
                          {(tag) => (
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                props.onTagClick?.(tag);
                              }}
                              style={{
                                display: 'inline-flex',
                                'align-items': 'center',
                                gap: tempoDesign.spacing.xs,
                                padding: `${tempoDesign.spacing.xs} ${tempoDesign.spacing.sm}`,
                                background: tempoDesign.colors.secondary,
                                border: 'none',
                                'border-radius': tempoDesign.radius.md,
                                'font-size': tempoDesign.typography.sizes.xs,
                                color: tempoDesign.colors.foreground,
                                cursor: 'pointer',
                                transition: `all ${tempoDesign.transitions.fast}`,
                              }}
                              onMouseEnter={(e) => {
                                e.currentTarget.style.background = tempoDesign.colors.primary;
                                e.currentTarget.style.color = tempoDesign.colors.primaryForeground;
                              }}
                              onMouseLeave={(e) => {
                                e.currentTarget.style.background = tempoDesign.colors.secondary;
                                e.currentTarget.style.color = tempoDesign.colors.foreground;
                              }}
                            >
                              <Tag size={10} />
                              {tag}
                            </button>
                          )}
                        </For>
                      </div>
                    </div>
                  </Show>
                </div>
              </Section>
            </Show>

            {/* Participants Section (for Events) */}
            <Show when={entry()!.type === 'event'}>
              <Section
                title="Participants"
                iconType="users"
                count={linkedEntries().length}
                accent={ENTRY_TYPE_COLORS.event.headerBg}
              >
                <Show
                  when={linkedEntries().length > 0}
                  fallback={
                    <div
                      style={{
                        padding: tempoDesign.spacing.lg,
                        'text-align': 'center',
                        background: tempoDesign.colors.secondary,
                        'border-radius': tempoDesign.radius.md,
                      }}
                    >
                      <UsersThree
                        size={32}
                        color={tempoDesign.colors.mutedForeground}
                        style={{ 'margin-bottom': tempoDesign.spacing.sm }}
                      />
                      <p
                        style={{
                          margin: 0,
                          'font-size': tempoDesign.typography.sizes.sm,
                          color: tempoDesign.colors.mutedForeground,
                        }}
                      >
                        No participants linked yet
                      </p>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={handleAddLink}
                        style={{ 'margin-top': tempoDesign.spacing.sm }}
                        aria-label="Add participant to this event"
                      >
                        Add Participant
                      </Button>
                    </div>
                  }
                >
                  <div>
                    <ParticipantGroup
                      type="person"
                      entries={linkedEntriesByType().person}
                      onNavigate={handleNavigateToEntry}
                    />
                    <ParticipantGroup
                      type="organization"
                      entries={linkedEntriesByType().organization}
                      onNavigate={handleNavigateToEntry}
                    />
                    <ParticipantGroup
                      type="place"
                      entries={linkedEntriesByType().place}
                      onNavigate={handleNavigateToEntry}
                    />

                    {/* Add button at bottom */}
                    <div style={{ display: 'flex', 'justify-content': 'flex-end' }}>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={handleAddLink}
                        aria-label="Add more participants"
                      >
                        Add More
                      </Button>
                    </div>
                  </div>
                </Show>
              </Section>
            </Show>

            {/* Connections Section (for Non-Events) */}
            <Show when={entry()!.type !== 'event'}>
              <Section
                title="Connections"
                iconType="link"
                count={linkedEntries().length}
                dataOnboardingId="tempo-entry-detail-connections"
              >
                <LedgerLinkedEntries
                  currentEntryId={props.entryId}
                  linkedEntries={linkedEntries()}
                  onAddLink={handleAddLink}
                  onLinkRemoved={refreshData}
                />
              </Section>
            </Show>

            {/* Cadences Section - Show for non-event types */}
            <Show when={entry()!.type !== 'event'}>
              <LedgerCadences
                entryId={entry()!.id}
                entryName={entry()!.name}
                onCadenceClick={(cadence) => {
                  navigate({ to: `/tempo/ledger/${cadence.id}` });
                }}
              />
            </Show>

            {/* External Links Section */}
            <Show when={entry()!.links && entry()!.links!.length > 0}>
              <Section title="Links" iconType="globe" count={entry()!.links!.length}>
                <ExternalLinksSection links={entry()!.links!} />
              </Section>
            </Show>

            {/* Linked Tasks Section */}
            <Section
              title="Tasks"
              iconType="tasks"
              count={taskLinks().length}
              dataOnboardingId="tempo-entry-detail-tasks"
            >
              <LedgerLinkedTasks
                entryId={props.entryId}
                taskLinks={taskLinks()}
                onUnlinked={refreshData}
              />
            </Section>
          </Column>

          {/* Right Column */}
          <Column gap="lg">
            {/* Timeline Section */}
            <Section
              title="Activity"
              iconType="clock"
              count={events().length}
              isPrimary
              dataOnboardingId="tempo-entry-detail-timeline"
            >
              <LedgerTimeline
                events={events()}
                isLoading={isLoading()}
                onCheckInClick={handleCheckInTimelineClick}
                onEntryClick={handleTimelineEntryClick}
              />
            </Section>

            {/* Comments Section */}
            <Section
              title="Notes"
              iconType="chat"
              count={comments().length}
              dataOnboardingId="tempo-entry-detail-comments"
            >
              <LedgerComments
                entryId={props.entryId}
                comments={comments()}
                onCommentAdded={refreshData}
                onCommentDeleted={refreshData}
              />
            </Section>
          </Column>
        </Grid>
      </Show>

      {/* Check-In Modal */}
      <Show when={showCheckInModal() && entry()}>
        <CheckInModal
          isOpen={showCheckInModal()}
          entry={entry()!}
          onClose={() => setShowCheckInModal(false)}
          onCompleted={handleCheckInCompleted}
        />
      </Show>

      {/* Link Entry Modal */}
      <Show when={showLinkModal() && entry()}>
        <LinkEntryModal
          isOpen={showLinkModal()}
          sourceEntryId={props.entryId}
          sourceEntryName={entry()!.name}
          sourceEntryType={entry()!.type}
          onClose={() => setShowLinkModal(false)}
          onLinked={handleLinkCreated}
        />
      </Show>

      {/* Edit Entry Modal */}
      <Show when={showEditModal() && entry()}>
        <EditEntryModal
          isOpen={showEditModal()}
          entry={entry()!}
          onClose={() => setShowEditModal(false)}
          onUpdated={handleEntryUpdated}
          onDeleted={handleEntryDeleted}
        />
      </Show>

      {/* Check-In Detail Modal */}
      <Show when={showCheckInDetailModal() && selectedCheckIn()}>
        <CheckInDetailModal
          isOpen={showCheckInDetailModal()}
          checkIn={selectedCheckIn()!}
          entryName={entry()!.name}
          entryType={entry()!.type}
          checkInTemplate={entry()!.checkInTemplate}
          onClose={() => {
            setShowCheckInDetailModal(false);
            setSelectedCheckIn(null);
          }}
        />
      </Show>
    </div>
  );
};
