/**
 * Ledger List
 *
 * Main list view for ledger entries with filtering by type and search.
 * Mobile-first design with Tempo styling.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import {
  Component,
  For,
  Show,
  createSignal,
  createMemo,
  createEffect,
  onCleanup,
  createSelector,
} from 'solid-js';
import { Portal } from 'solid-js/web';
import { useNavigate } from '@tanstack/solid-router';
import { subscribeToTempoSync } from '@shared/sync';
import {
  Plus,
  MagnifyingGlass,
  User,
  MapPin,
  Cube,
  Buildings,
  CalendarBlank,
  FunnelSimple,
  SquaresFour,
  Stack,
  Folder,
  SortAscending,
  SortDescending,
  CaretDown,
  Upload,
  ListBullets,
  Tag,
  Star,
  CaretRight,
  Clock,
  CheckSquare,
  X,
  Archive,
  DotsThreeVertical,
} from 'phosphor-solid';
import { haptics } from '@/lib/haptics';
import { MobileBottomSheet } from '../../queue/components/mobile/MobileBottomSheet';
import { tempoDesign } from '../../theme/tempo-design';
import { useMobile } from '../../../tenure/lib/use-mobile';
import { LedgerEntryCard } from './LedgerEntryCard';
import { TemporalOrganizationView } from './TemporalOrganizationView';
import { BulkActionsBar } from './BulkActionsBar';
import { LedgerService } from '../services/ledger.service';
import { BulkTagModal, type BulkTagMode } from '../modals/BulkTagModal';
import { BulkStatusModal } from '../modals/BulkStatusModal';
import { BulkLinkModal } from '../modals/BulkLinkModal';
import {
  type LedgerEntry,
  type LedgerEntryType,
  type TagMetadata,
  TAG_TYPE_COLORS,
  TAG_STATUS_CONFIG,
} from '@shared/core';
import { Button } from '../../ui/button';
import { logger } from '@shared/auth';
import {
  injectAuroraStyles,
  auroraBackgroundStyle,
  floatingOrbStyle,
  contentWrapperStyle,
} from '../../ui/aurora-effects';
import { tempoToast } from '../../ui/toast-store';
import { useOnboarding, ContextualHint, TEMPO_STEPS } from '../../onboarding';
import { VirtualList } from '../../../common/VirtualList';
import { Grid } from '@shared/ui';

const log = logger.create('LedgerList');

export interface LedgerListProps {
  onCreateEntry?: () => void;
  onImport?: () => void;
  onTagClick?: (tagName: string) => void;
  onBrowseAllTags?: () => void;
  /** Quick create a new composition */
  onCreateComposition?: () => void;
  /** Quick create a new collection */
  onCreateCollection?: () => void;
  refreshTrigger?: number; // Increment to trigger refresh
}

type FilterType = LedgerEntryType | 'all';
type ViewMode = 'list' | 'grid' | 'temporal';

const VIEW_MODE_STORAGE_KEY = 'tempo_ledger_view_mode';

/**
 * Get persisted view mode from localStorage
 */
function getPersistedViewMode(): ViewMode {
  try {
    const stored = localStorage.getItem(VIEW_MODE_STORAGE_KEY);
    if (stored === 'list' || stored === 'grid' || stored === 'temporal') {
      return stored;
    }
  } catch {
    // localStorage not available or error reading
  }
  return 'list'; // default
}

/**
 * Persist view mode to localStorage
 */
function persistViewMode(mode: ViewMode): void {
  try {
    localStorage.setItem(VIEW_MODE_STORAGE_KEY, mode);
  } catch {
    // localStorage not available or error writing
  }
}

const FILTER_TABS: { id: FilterType; label: string; icon?: typeof User }[] = [
  { id: 'all', label: 'All' },
  { id: 'person', label: 'People', icon: User },
  { id: 'organization', label: 'Orgs', icon: Buildings },
  { id: 'event', label: 'Events', icon: CalendarBlank },
  { id: 'place', label: 'Places', icon: MapPin },
  { id: 'thing', label: 'Things', icon: Cube },
];

export const LedgerList: Component<LedgerListProps> = (props) => {
  const navigate = useNavigate();
  const isMobile = useMobile();

  const [entries, setEntries] = createSignal<LedgerEntry[]>([]);
  const [filter, setFilter] = createSignal<FilterType>('all');
  const [searchQuery, setSearchQuery] = createSignal('');
  const [isLoading, setIsLoading] = createSignal(true);
  const [taskCounts, setTaskCounts] = createSignal<Record<string, number>>({});
  const [linkCounts, setLinkCounts] = createSignal<Record<string, number>>({});
  const [projects, setProjects] = createSignal<TagMetadata[]>([]);
  const [collections, setCollections] = createSignal<TagMetadata[]>([]);
  const [pinnedTags, setPinnedTags] = createSignal<Array<{ tagName: string; entryCount: number }>>(
    []
  );
  const [totalTagCount, setTotalTagCount] = createSignal(0);

  // Selection state
  const [selectionMode, setSelectionMode] = createSignal(false);
  const [selectedIds, setSelectedIds] = createSignal<Set<string>>(new Set());

  // Create selector for efficient selection checking
  const isEntrySelected = createSelector(
    () => Array.from(selectedIds()),
    (entryId: string, selectedArray) => selectedArray.includes(entryId)
  );

  // Bulk action modal state
  const [showBulkTagModal, setShowBulkTagModal] = createSignal(false);
  const [bulkTagMode, setBulkTagMode] = createSignal<BulkTagMode>('add');
  const [showBulkStatusModal, setShowBulkStatusModal] = createSignal(false);
  const [showBulkLinkModal, setShowBulkLinkModal] = createSignal(false);

  // Sort state: 'smart' is the default (favorites first + usage heat)
  type SortMode = 'smart' | 'name-asc' | 'name-desc' | 'newest' | 'oldest';
  const [sortMode, setSortMode] = createSignal<SortMode>('smart');

  // View mode state - persisted in localStorage
  const [viewMode, setViewMode] = createSignal<ViewMode>(getPersistedViewMode());

  // Show archived entries toggle (hidden by default)
  const [showArchived, setShowArchived] = createSignal(false);

  // Persist view mode when it changes
  createEffect(() => {
    persistViewMode(viewMode());
  });

  const sortLabel = () => {
    switch (sortMode()) {
      case 'smart':
        return 'Smart';
      case 'name-asc':
        return 'A-Z';
      case 'name-desc':
        return 'Z-A';
      case 'newest':
        return 'Newest';
      case 'oldest':
        return 'Oldest';
    }
  };

  const sortIcon = () => {
    switch (sortMode()) {
      case 'smart':
        return Star;
      case 'name-asc':
      case 'oldest':
        return SortAscending;
      case 'name-desc':
      case 'newest':
        return SortDescending;
    }
  };

  // Sort dropdown state
  const [showSortDropdown, setShowSortDropdown] = createSignal(false);
  const [sortDropdownPos, setSortDropdownPos] = createSignal({ x: 0, y: 0 });
  let sortButtonRef: HTMLButtonElement | undefined;

  // Mobile ellipsis ("more") menu sheet
  const [showMobileMoreSheet, setShowMobileMoreSheet] = createSignal(false);

  // Mobile compositions/collections accordion state
  const [compositionsOpen, setCompositionsOpen] = createSignal(true);
  const [collectionsOpen, setCollectionsOpen] = createSignal(false);

  const openSortDropdown = () => {
    if (sortButtonRef) {
      const rect = sortButtonRef.getBoundingClientRect();
      setSortDropdownPos({
        x: rect.right - 120, // Align right edge
        y: rect.bottom + 4,
      });
    }
    setShowSortDropdown(true);
  };

  // Close dropdown when clicking outside
  createEffect(() => {
    if (showSortDropdown()) {
      const handleClickOutside = (e: MouseEvent) => {
        if (sortButtonRef && !sortButtonRef.contains(e.target as Node)) {
          setShowSortDropdown(false);
        }
      };
      document.addEventListener('click', handleClickOutside);
      return () => document.removeEventListener('click', handleClickOutside);
    }
  });

  const SORT_OPTIONS: { value: SortMode; label: string }[] = [
    { value: 'smart', label: 'Smart (Favorites + Usage)' },
    { value: 'name-asc', label: 'Name A-Z' },
    { value: 'name-desc', label: 'Name Z-A' },
    { value: 'newest', label: 'Newest First' },
    { value: 'oldest', label: 'Oldest First' },
  ];

  // ===========================================================================
  // SELECTION HELPERS
  // ===========================================================================

  const toggleSelectionMode = () => {
    if (selectionMode()) {
      // Exit selection mode - clear selections
      setSelectionMode(false);
      setSelectedIds(new Set<string>());
    } else {
      // Enter selection mode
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
    const allFilteredIds = filteredEntries().map((e) => e.id);
    setSelectedIds(new Set<string>(allFilteredIds));
  };

  // Count of selected items
  const selectedCount = () => selectedIds().size;

  // Get selected entries
  const selectedEntries = () => entries().filter((e) => selectedIds().has(e.id));

  // Memoized lookup functions for counts (more efficient than signal access in loops)
  const getTaskCount = createMemo(() => {
    const counts = taskCounts();
    return (entryId: string) => counts[entryId] || 0;
  });

  const getLinkCount = createMemo(() => {
    const counts = linkCounts();
    return (entryId: string) => counts[entryId] || 0;
  });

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
    void loadEntries();
    const action = bulkTagMode() === 'add' ? 'added to' : 'removed from';
    tempoToast.success(
      `Tag ${action} ${modifiedCount} ${modifiedCount === 1 ? 'entry' : 'entries'}`
    );
  };

  const handleBulkStatusComplete = (modifiedCount: number) => {
    log.info(`Bulk status operation complete: ${modifiedCount} entries modified`);
    setShowBulkStatusModal(false);
    toggleSelectionMode();
    void loadEntries();
    tempoToast.success(
      `Status updated for ${modifiedCount} ${modifiedCount === 1 ? 'entry' : 'entries'}`
    );
  };

  const handleBulkLinkComplete = (createdCount: number) => {
    log.info(`Bulk link operation complete: ${createdCount} links created`);
    setShowBulkLinkModal(false);
    toggleSelectionMode();
    void loadEntries();
    tempoToast.success(`Created ${createdCount} ${createdCount === 1 ? 'link' : 'links'}`);
  };

  // Load entries
  const loadEntries = async () => {
    setIsLoading(true);
    try {
      const allEntries = await LedgerService.getAllEntries();
      setEntries(allEntries);

      // Load counts for each entry
      const tasks: Record<string, number> = {};
      const links: Record<string, number> = {};

      for (const entry of allEntries) {
        const [taskLinks, relations] = await Promise.all([
          LedgerService.getTaskLinksForEntry(entry.id),
          LedgerService.getRelationsForEntry(entry.id),
        ]);
        tasks[entry.id] = taskLinks.length;
        links[entry.id] = relations.length;
      }

      setTaskCounts(tasks);
      setLinkCounts(links);
    } catch (error) {
      log.error('Failed to load entries', error);
    } finally {
      setIsLoading(false);
    }
  };

  createEffect(() => {
    loadEntries();

    // Listen for sync updates from other tabs/devices (centralized via StorageEventBus)
    const unsubscribeSync = subscribeToTempoSync(() => {
      log.debug('Sync update detected, reloading ledger entries');
      void loadEntries();
    });
    onCleanup(() => unsubscribeSync());
  });

  // Add after the existing loadEntries createEffect
  createEffect(() => {
    // Watch refreshTrigger for external refresh requests
    const trigger = props.refreshTrigger;
    if (trigger !== undefined && trigger > 0) {
      void loadEntries();
    }
  });

  // Load compositions, collections, and pinned tags
  createEffect(() => {
    const loadTagData = async () => {
      try {
        const [compositionList, collectionList, allTags] = await Promise.all([
          LedgerService.getCompositions(),
          LedgerService.getCollections(),
          LedgerService.getAllTagsWithStats(),
        ]);
        setProjects(compositionList);
        setCollections(collectionList);
        setTotalTagCount(allTags.length);

        // Get pinned tags (regular tags only, not compositions/collections)
        const pinned = allTags
          .filter((t) => t.isPinned && (!t.metadata?.type || t.metadata.type === 'tag'))
          .map((t) => ({
            tagName: t.tagName,
            entryCount: t.entryCount,
          }));
        setPinnedTags(pinned);
      } catch (error) {
        log.error('Failed to load tag data', error);
      }
    };
    void loadTagData();
  });

  // Inject aurora animation styles
  createEffect(() => {
    injectAuroraStyles();
  });

  // Filtered and sorted entries
  const filteredEntries = createMemo(() => {
    let result = entries();

    // Filter out archived entries unless showArchived is enabled
    if (!showArchived()) {
      result = result.filter((e) => e.status !== 'archived');
    }

    // Filter by type
    if (filter() !== 'all') {
      result = result.filter((e) => e.type === filter());
    }

    // Filter by search query
    const query = searchQuery().toLowerCase().trim();
    if (query) {
      result = result.filter(
        (e) =>
          e.name.toLowerCase().includes(query) ||
          e.description?.toLowerCase().includes(query) ||
          e.tags?.some((t) => t.toLowerCase().includes(query))
      );
    }

    // Sort based on current mode
    const sorted = [...result];

    // Heat sort function - higher heat comes first
    const byHeat = (a: LedgerEntry, b: LedgerEntry): number => {
      // Primary: accessCount desc
      const accessDiff = (b.accessCount || 0) - (a.accessCount || 0);
      if (accessDiff !== 0) return accessDiff;

      // Secondary: lastAccessedAt desc (nulls last)
      if (a.lastAccessedAt && b.lastAccessedAt) {
        const timeDiff =
          new Date(b.lastAccessedAt).getTime() - new Date(a.lastAccessedAt).getTime();
        if (timeDiff !== 0) return timeDiff;
      } else if (a.lastAccessedAt) {
        return -1; // a has access, b doesn't -> a first
      } else if (b.lastAccessedAt) {
        return 1; // b has access, a doesn't -> b first
      }

      // Tertiary fallback (for zero-heat entries): updatedAt desc
      return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
    };

    switch (sortMode()) {
      case 'smart':
        // Smart sort: favorites first (sorted by heat), then non-favorites (sorted by heat)
        sorted.sort((a, b) => {
          // Favorites always come first
          if (a.isFavorite !== b.isFavorite) {
            return a.isFavorite ? -1 : 1;
          }
          // Within same favorite status, sort by heat
          return byHeat(a, b);
        });
        break;
      case 'name-asc':
        sorted.sort((a, b) => a.name.localeCompare(b.name));
        break;
      case 'name-desc':
        sorted.sort((a, b) => b.name.localeCompare(a.name));
        break;
      case 'newest':
        sorted.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
        break;
      case 'oldest':
        sorted.sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
        break;
    }

    return sorted;
  });

  // Entries due for check-in (show at top)
  const dueEntries = createMemo(() => {
    const today = new Date().toISOString().split('T')[0];
    return filteredEntries().filter(
      (e) => e.status === 'active' && e.nextCheckIn && e.nextCheckIn <= today
    );
  });

  const otherEntries = createMemo(() => {
    const dueIds = new Set(dueEntries().map((e) => e.id));
    return filteredEntries().filter((e) => !dueIds.has(e.id));
  });

  const handleEntryClick = (entry: LedgerEntry) => {
    navigate({ to: `/tempo/ledger/${entry.id}` });
  };

  // Handle favorite toggle - updates local state optimistically
  const handleToggleFavorite = async (entryId: string) => {
    try {
      const updated = await LedgerService.toggleFavorite(entryId);
      if (updated) {
        // Update local state to reflect the change
        setEntries((prev) => prev.map((e) => (e.id === entryId ? updated : e)));
      }
    } catch (error) {
      log.error('Failed to toggle favorite', error);
      tempoToast.error('Failed to update favorite');
    }
  };

  return (
    <div
      style={{
        display: 'flex',
        'flex-direction': 'column',
        gap: '20px',
        position: 'relative',
      }}
    >
      {/* Aurora Background - Subtle atmospheric gradient */}
      <div style={auroraBackgroundStyle} />

      {/* Floating orb for extra atmosphere */}
      <div style={floatingOrbStyle} />

      {/* Content wrapper with relative positioning */}
      <div style={contentWrapperStyle}>
        {/* Header */}
        <div
          style={{
            display: 'flex',
            'justify-content': 'space-between',
            'align-items': 'flex-start',
            gap: '20px',
            padding: '0 4px',
          }}
        >
          <div style={{ flex: 1 }}>
            <h2
              style={{
                'font-size': tempoDesign.typography.sizes['2xl'],
                'font-weight': tempoDesign.typography.weights.bold,
                margin: '0 0 8px 0',
                color: tempoDesign.colors.foreground,
                'letter-spacing': '-0.02em',
                'text-shadow': '0 2px 12px rgba(94, 106, 210, 0.3)',
              }}
            >
              {/* Title hidden on mobile - shown in header breadcrumb instead */}
              <Show when={!isMobile()}>The Ledger</Show>
            </h2>
            {/* Subtitle hidden on mobile — saves vertical space */}
            <Show when={!isMobile()}>
              <p
                style={{
                  'font-size': tempoDesign.typography.sizes.base,
                  color: tempoDesign.colors.mutedForeground,
                  margin: 0,
                  'line-height': tempoDesign.typography.lineHeights.relaxed,
                }}
              >
                Track people, places, and things that matter to you
              </p>
            </Show>
          </div>

          <div style={{ display: 'flex', gap: '8px', 'align-items': 'center', 'flex-shrink': 0 }}>
            {/* Desktop: Import button visible */}
            <Show when={!isMobile()}>
              <Button
                variant="ghost"
                data-onboarding-id="tempo-ledger-import"
                onClick={props.onImport}
                style={{
                  display: 'flex',
                  'align-items': 'center',
                  gap: '6px',
                  height: '48px',
                  'padding-left': '16px',
                  'padding-right': '16px',
                  'font-size': tempoDesign.typography.sizes.sm,
                  color: tempoDesign.colors.mutedForeground,
                }}
              >
                <Upload size={18} />
                Import
              </Button>
            </Show>

            {/* New Entry button — full label on desktop, icon+label on mobile */}
            <Button
              variant="default"
              data-onboarding-id="tempo-create-entry-btn"
              onClick={() => {
                haptics.light();
                props.onCreateEntry?.();
              }}
              style={{
                display: 'flex',
                'align-items': 'center',
                gap: '8px',
                height: '48px',
                'padding-left': isMobile() ? '16px' : '20px',
                'padding-right': isMobile() ? '16px' : '20px',
                'font-size': tempoDesign.typography.sizes.base,
                'font-weight': tempoDesign.typography.weights.semibold,
                background: `linear-gradient(90deg, ${tempoDesign.colors.primary} 0%, ${tempoDesign.colors.primary}dd 100%)`,
                color: '#FFFFFF',
                border: 'none',
                'border-radius': tempoDesign.radius.md,
                'box-shadow': `0 4px 16px ${tempoDesign.colors.primary}50, 0 0 24px rgba(94, 106, 210, 0.2)`,
                transition: 'all 0.2s cubic-bezier(0.4, 0, 0.2, 1)',
                '-webkit-tap-highlight-color': 'transparent',
                'touch-action': 'manipulation',
              }}
            >
              <Plus size={20} weight="bold" />
              New Entry
            </Button>

            {/* Mobile: Ellipsis "more" button — Import, Sort, View, Archive, Select */}
            <Show when={isMobile()}>
              <button
                type="button"
                onClick={() => {
                  haptics.light();
                  setShowMobileMoreSheet(true);
                }}
                style={{
                  display: 'flex',
                  'align-items': 'center',
                  'justify-content': 'center',
                  width: '48px',
                  height: '48px',
                  'flex-shrink': 0,
                  background: tempoDesign.colors.secondary,
                  border: `1px solid ${tempoDesign.colors.border}`,
                  'border-radius': tempoDesign.radius.md,
                  color: tempoDesign.colors.foreground,
                  cursor: 'pointer',
                  '-webkit-tap-highlight-color': 'transparent',
                  'touch-action': 'manipulation',
                }}
                aria-label="More options"
              >
                <DotsThreeVertical size={22} weight="bold" />
              </button>
            </Show>
          </div>
        </div>

        {/* Search Bar */}
        <div
          data-onboarding-id="tempo-ledger-search"
          style={{
            position: 'relative',
          }}
        >
          <MagnifyingGlass
            size={18}
            style={{
              position: 'absolute',
              left: '12px',
              top: '50%',
              transform: 'translateY(-50%)',
              color: tempoDesign.colors.mutedForeground,
              'pointer-events': 'none',
            }}
          />
          <input
            type="text"
            placeholder="Search entries..."
            value={searchQuery()}
            onInput={(e) => setSearchQuery(e.currentTarget.value)}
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
              transition: `border-color ${tempoDesign.transitions.fast}`,
            }}
            onFocus={(e) => {
              e.currentTarget.style.borderColor = tempoDesign.colors.ring;
            }}
            onBlur={(e) => {
              e.currentTarget.style.borderColor = tempoDesign.colors.input;
            }}
          />
        </div>

        {/* Filter Tabs Row */}
        <div
          style={{
            display: 'flex',
            'align-items': 'center',
            'justify-content': 'space-between',
            gap: tempoDesign.spacing.md,
          }}
        >
          {/* Filter Tabs - Left side */}
          <div
            data-onboarding-id="tempo-entry-type-filters"
            style={{
              display: 'flex',
              gap: tempoDesign.spacing.xs,
              'overflow-x': 'auto',
              '-webkit-overflow-scrolling': 'touch',
              flex: 1,
            }}
          >
            <For each={FILTER_TABS}>
              {(tab) => {
                const isActive = () => filter() === tab.id;
                const Icon = tab.icon;

                return (
                  <button
                    onClick={() => setFilter(tab.id)}
                    style={{
                      display: 'flex',
                      'align-items': 'center',
                      gap: tempoDesign.spacing.xs,
                      padding: `${tempoDesign.spacing.sm} ${tempoDesign.spacing.md}`,
                      background: isActive()
                        ? tempoDesign.colors.primary
                        : tempoDesign.colors.secondary,
                      border: 'none',
                      'border-radius': tempoDesign.radius.full,
                      'font-size': tempoDesign.typography.sizes.sm,
                      'font-weight': tempoDesign.typography.weights.medium,
                      'font-family': tempoDesign.typography.fontFamily,
                      color: isActive()
                        ? tempoDesign.colors.primaryForeground
                        : tempoDesign.colors.secondaryForeground,
                      cursor: 'pointer',
                      'white-space': 'nowrap',
                      'min-height': '36px',
                      transition: `all ${tempoDesign.transitions.fast}`,
                    }}
                  >
                    <Show when={Icon} keyed>
                      {(IconComponent) => <IconComponent size={14} />}
                    </Show>
                    <span>{tab.label}</span>
                    <Show when={tab.id !== 'all'}>
                      <span
                        style={{
                          padding: '1px 6px',
                          background: isActive()
                            ? 'rgba(255,255,255,0.2)'
                            : 'rgba(255,255,255,0.1)',
                          'border-radius': tempoDesign.radius.full,
                          'font-size': tempoDesign.typography.sizes.xs,
                        }}
                      >
                        {
                          entries().filter(
                            (e) => e.type === tab.id && (showArchived() || e.status !== 'archived')
                          ).length
                        }
                      </span>
                    </Show>
                  </button>
                );
              }}
            </For>
          </div>

          {/* Desktop-only controls: Archive, Select, View toggle, Sort */}
          <Show when={!isMobile()}>
            {/* Show Archived Toggle */}
            <button
              type="button"
              onClick={() => setShowArchived(!showArchived())}
              style={{
                display: 'flex',
                'align-items': 'center',
                gap: '6px',
                padding: '8px 12px',
                'border-radius': tempoDesign.radius.md,
                border: showArchived()
                  ? `1px solid ${tempoDesign.colors.primary}`
                  : `1px solid ${tempoDesign.colors.border}`,
                background: showArchived() ? `${tempoDesign.colors.primary}15` : 'transparent',
                color: showArchived()
                  ? tempoDesign.colors.primary
                  : tempoDesign.colors.mutedForeground,
                'font-size': tempoDesign.typography.sizes.sm,
                'font-weight': tempoDesign.typography.weights.medium,
                'font-family': tempoDesign.typography.fontFamily,
                cursor: 'pointer',
                'flex-shrink': 0,
                transition: `all ${tempoDesign.transitions.fast}`,
              }}
              aria-label={showArchived() ? 'Hide archived entries' : 'Show archived entries'}
              title={showArchived() ? 'Hide archived entries' : 'Show archived entries'}
            >
              <Archive size={16} weight={showArchived() ? 'fill' : 'regular'} />
              <span>Archived</span>
            </button>

            {/* Select Toggle - Only show for list/grid views (not temporal) */}
            <Show when={viewMode() !== 'temporal'}>
              <button
                type="button"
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
                <span>{selectionMode() ? 'Cancel' : 'Select'}</span>
              </button>
            </Show>

            {/* View Toggle */}
            <div
              data-onboarding-id="tempo-ledger-view-toggle"
              style={{
                display: 'flex',
                'border-radius': tempoDesign.radius.md,
                border: `1px solid ${tempoDesign.colors.border}`,
                overflow: 'hidden',
                'flex-shrink': 0,
              }}
            >
              <button
                type="button"
                onClick={() => setViewMode('list')}
                style={{
                  display: 'flex',
                  'align-items': 'center',
                  'justify-content': 'center',
                  width: '36px',
                  height: '36px',
                  border: 'none',
                  background: viewMode() === 'list' ? tempoDesign.colors.secondary : 'transparent',
                  color:
                    viewMode() === 'list'
                      ? tempoDesign.colors.foreground
                      : tempoDesign.colors.mutedForeground,
                  cursor: 'pointer',
                }}
                aria-label="List view"
                title="List view"
              >
                <ListBullets size={18} />
              </button>
              <button
                type="button"
                onClick={() => setViewMode('grid')}
                style={{
                  display: 'flex',
                  'align-items': 'center',
                  'justify-content': 'center',
                  width: '36px',
                  height: '36px',
                  border: 'none',
                  background: viewMode() === 'grid' ? tempoDesign.colors.secondary : 'transparent',
                  color:
                    viewMode() === 'grid'
                      ? tempoDesign.colors.foreground
                      : tempoDesign.colors.mutedForeground,
                  cursor: 'pointer',
                }}
                aria-label="Grid view"
                title="Grid view"
              >
                <SquaresFour size={18} />
              </button>
              <button
                type="button"
                onClick={() => setViewMode('temporal')}
                style={{
                  display: 'flex',
                  'align-items': 'center',
                  'justify-content': 'center',
                  width: '36px',
                  height: '36px',
                  border: 'none',
                  background:
                    viewMode() === 'temporal' ? tempoDesign.colors.secondary : 'transparent',
                  color:
                    viewMode() === 'temporal'
                      ? tempoDesign.colors.foreground
                      : tempoDesign.colors.mutedForeground,
                  cursor: 'pointer',
                }}
                aria-label="Temporal view"
                title="Temporal organization view"
              >
                <Clock size={18} />
              </button>
            </div>
          </Show>

          {/* Sort Control - Desktop: dark glass card with dropdown */}
          <Show when={!isMobile()}>
            <div
              style={{
                position: 'relative',
                'flex-shrink': 0,
              }}
            >
              <button
                ref={sortButtonRef}
                data-onboarding-id="tempo-ledger-sort"
                onClick={openSortDropdown}
                style={{
                  display: 'flex',
                  'align-items': 'center',
                  gap: '8px',
                  padding: '8px 12px',
                  background: tempoDesign.colors.glass.dark,
                  'backdrop-filter': 'blur(12px)',
                  '-webkit-backdrop-filter': 'blur(12px)',
                  border: `1px solid ${tempoDesign.colors.glass.darkBorder}`,
                  'border-radius': tempoDesign.radius.lg,
                  color: tempoDesign.colors.foreground,
                  'font-size': tempoDesign.typography.sizes.xs,
                  'font-weight': tempoDesign.typography.weights.medium,
                  'font-family': tempoDesign.typography.fontFamily,
                  cursor: 'pointer',
                  transition: `all ${tempoDesign.transitions.fast}`,
                }}
              >
                {(() => {
                  const Icon = sortIcon();
                  return <Icon size={14} />;
                })()}
                <span>{sortLabel()}</span>
                <CaretDown size={12} style={{ opacity: 0.7 }} />
              </button>

              <Show when={showSortDropdown()}>
                <Portal>
                  <div
                    style={{
                      position: 'fixed',
                      top: `${sortDropdownPos().y}px`,
                      left: `${sortDropdownPos().x}px`,
                      'min-width': '140px',
                      background: tempoDesign.colors.card,
                      border: `1px solid ${tempoDesign.colors.border}`,
                      'border-radius': tempoDesign.radius.md,
                      'box-shadow': tempoDesign.shadows.lg,
                      'z-index': 10000,
                      overflow: 'hidden',
                    }}
                  >
                    <For each={SORT_OPTIONS}>
                      {(option) => {
                        const isSelected = () => sortMode() === option.value;
                        return (
                          <button
                            onClick={() => {
                              setSortMode(option.value);
                              setShowSortDropdown(false);
                            }}
                            style={{
                              display: 'flex',
                              'align-items': 'center',
                              gap: '8px',
                              width: '100%',
                              padding: '10px 12px',
                              background: isSelected()
                                ? tempoDesign.colors.secondary
                                : 'transparent',
                              border: 'none',
                              color: isSelected()
                                ? tempoDesign.colors.foreground
                                : tempoDesign.colors.mutedForeground,
                              'font-size': tempoDesign.typography.sizes.sm,
                              'font-weight': isSelected()
                                ? tempoDesign.typography.weights.medium
                                : tempoDesign.typography.weights.normal,
                              'font-family': tempoDesign.typography.fontFamily,
                              cursor: 'pointer',
                              'text-align': 'left',
                              transition: `all ${tempoDesign.transitions.fast}`,
                            }}
                            onMouseEnter={(e) => {
                              if (!isSelected()) {
                                e.currentTarget.style.background = tempoDesign.colors.secondary;
                                e.currentTarget.style.color = tempoDesign.colors.foreground;
                              }
                            }}
                            onMouseLeave={(e) => {
                              if (!isSelected()) {
                                e.currentTarget.style.background = 'transparent';
                                e.currentTarget.style.color = tempoDesign.colors.mutedForeground;
                              }
                            }}
                          >
                            {option.label}
                          </button>
                        );
                      }}
                    </For>
                  </div>
                </Portal>
              </Show>
            </div>
          </Show>
          {/* end desktop-only sort */}
        </div>

        {/* Compositions, Collections & Tags Section */}
        <Show when={true}>
          {/* ── Mobile: stacked accordion dropdowns ── */}
          <Show when={isMobile()}>
            <div
              style={{
                display: 'flex',
                'flex-direction': 'column',
                gap: '8px',
              }}
            >
              {/* Compositions accordion */}
              <div
                style={{
                  background: tempoDesign.colors.secondary,
                  'border-radius': tempoDesign.radius.lg,
                  border: `1px solid ${tempoDesign.colors.border}`,
                  overflow: 'hidden',
                }}
                data-onboarding-id="tempo-ledger-compositions"
              >
                {/* Accordion header row — NOT a button so we can nest the + button safely */}
                <div
                  style={{
                    display: 'flex',
                    'align-items': 'center',
                    'min-height': '52px',
                  }}
                >
                  {/* Toggle area — flex:1 tappable region */}
                  <div
                    role="button"
                    tabIndex={0}
                    aria-expanded={compositionsOpen()}
                    onClick={() => {
                      haptics.light();
                      setCompositionsOpen(!compositionsOpen());
                    }}
                    onKeyDown={(e) => e.key === 'Enter' && setCompositionsOpen(!compositionsOpen())}
                    style={{
                      display: 'flex',
                      'align-items': 'center',
                      flex: 1,
                      padding: '14px 8px 14px 16px',
                      gap: '8px',
                      cursor: 'pointer',
                      '-webkit-tap-highlight-color': 'transparent',
                      'touch-action': 'manipulation',
                    }}
                  >
                    <Stack size={14} color={TAG_TYPE_COLORS.composition} weight="duotone" />
                    <span
                      style={{
                        flex: 1,
                        'text-align': 'left',
                        'font-size': tempoDesign.typography.sizes.sm,
                        'font-weight': tempoDesign.typography.weights.semibold,
                        color: tempoDesign.colors.foreground,
                      }}
                    >
                      Compositions
                    </span>
                    <Show when={projects().length > 0}>
                      <span
                        style={{
                          'font-size': tempoDesign.typography.sizes.xs,
                          color: tempoDesign.colors.mutedForeground,
                        }}
                      >
                        {projects().length}
                      </span>
                    </Show>
                    <CaretDown
                      size={14}
                      color={tempoDesign.colors.mutedForeground}
                      style={{
                        transform: compositionsOpen() ? 'rotate(180deg)' : 'rotate(0deg)',
                        transition: 'transform 0.2s ease',
                      }}
                    />
                  </div>
                  {/* + button — sibling, not child, of the toggle */}
                  <button
                    type="button"
                    onClick={() => {
                      haptics.light();
                      props.onCreateComposition?.();
                    }}
                    style={{
                      display: 'flex',
                      'align-items': 'center',
                      'justify-content': 'center',
                      width: '36px',
                      height: '36px',
                      'flex-shrink': 0,
                      'margin-right': '10px',
                      background: `${TAG_TYPE_COLORS.composition}20`,
                      border: `1px solid ${TAG_TYPE_COLORS.composition}40`,
                      'border-radius': tempoDesign.radius.sm,
                      cursor: 'pointer',
                      color: TAG_TYPE_COLORS.composition,
                      padding: 0,
                      '-webkit-tap-highlight-color': 'transparent',
                      'touch-action': 'manipulation',
                    }}
                    aria-label="Create new composition"
                  >
                    <Plus size={14} weight="bold" />
                  </button>
                </div>
                <Show when={compositionsOpen() && projects().length > 0}>
                  <div
                    style={{
                      padding: '0 16px 14px',
                      display: 'flex',
                      gap: '8px',
                      'flex-wrap': 'wrap',
                    }}
                  >
                    <For each={projects()}>
                      {(project) => (
                        <button
                          onClick={() => {
                            haptics.light();
                            props.onTagClick?.(project.name);
                          }}
                          style={{
                            display: 'flex',
                            'align-items': 'center',
                            gap: '6px',
                            padding: '6px 12px',
                            background: `${project.color || TAG_TYPE_COLORS.composition}15`,
                            border: `1px solid ${project.color || TAG_TYPE_COLORS.composition}30`,
                            'border-radius': tempoDesign.radius.md,
                            cursor: 'pointer',
                            color: project.color || TAG_TYPE_COLORS.composition,
                            'font-size': tempoDesign.typography.sizes.sm,
                            'font-weight': tempoDesign.typography.weights.medium,
                            '-webkit-tap-highlight-color': 'transparent',
                            'touch-action': 'manipulation',
                          }}
                        >
                          #{project.name}
                          <Show when={project.status}>
                            <span
                              style={{
                                width: '6px',
                                height: '6px',
                                'border-radius': tempoDesign.radius.full,
                                background: TAG_STATUS_CONFIG[project.status!].color,
                              }}
                            />
                          </Show>
                        </button>
                      )}
                    </For>
                  </div>
                </Show>
              </div>

              {/* Collections accordion */}
              <div
                style={{
                  background: tempoDesign.colors.secondary,
                  'border-radius': tempoDesign.radius.lg,
                  border: `1px solid ${tempoDesign.colors.border}`,
                  overflow: 'hidden',
                }}
                data-onboarding-id="tempo-ledger-collections"
              >
                {/* Accordion header row — NOT a button so we can nest the + button safely */}
                <div
                  style={{
                    display: 'flex',
                    'align-items': 'center',
                    'min-height': '52px',
                  }}
                >
                  {/* Toggle area — flex:1 tappable region */}
                  <div
                    role="button"
                    tabIndex={0}
                    aria-expanded={collectionsOpen()}
                    onClick={() => {
                      haptics.light();
                      setCollectionsOpen(!collectionsOpen());
                    }}
                    onKeyDown={(e) => e.key === 'Enter' && setCollectionsOpen(!collectionsOpen())}
                    style={{
                      display: 'flex',
                      'align-items': 'center',
                      flex: 1,
                      padding: '14px 8px 14px 16px',
                      gap: '8px',
                      cursor: 'pointer',
                      '-webkit-tap-highlight-color': 'transparent',
                      'touch-action': 'manipulation',
                    }}
                  >
                    <Folder size={14} color={TAG_TYPE_COLORS.collection} weight="duotone" />
                    <span
                      style={{
                        flex: 1,
                        'text-align': 'left',
                        'font-size': tempoDesign.typography.sizes.sm,
                        'font-weight': tempoDesign.typography.weights.semibold,
                        color: tempoDesign.colors.foreground,
                      }}
                    >
                      Collections
                    </span>
                    <Show when={collections().length > 0}>
                      <span
                        style={{
                          'font-size': tempoDesign.typography.sizes.xs,
                          color: tempoDesign.colors.mutedForeground,
                        }}
                      >
                        {collections().length}
                      </span>
                    </Show>
                    <CaretDown
                      size={14}
                      color={tempoDesign.colors.mutedForeground}
                      style={{
                        transform: collectionsOpen() ? 'rotate(180deg)' : 'rotate(0deg)',
                        transition: 'transform 0.2s ease',
                      }}
                    />
                  </div>
                  {/* + button — sibling, not child, of the toggle */}
                  <button
                    type="button"
                    onClick={() => {
                      haptics.light();
                      props.onCreateCollection?.();
                    }}
                    style={{
                      display: 'flex',
                      'align-items': 'center',
                      'justify-content': 'center',
                      width: '36px',
                      height: '36px',
                      'flex-shrink': 0,
                      'margin-right': '10px',
                      background: `${TAG_TYPE_COLORS.collection}20`,
                      border: `1px solid ${TAG_TYPE_COLORS.collection}40`,
                      'border-radius': tempoDesign.radius.sm,
                      cursor: 'pointer',
                      color: TAG_TYPE_COLORS.collection,
                      padding: 0,
                      '-webkit-tap-highlight-color': 'transparent',
                      'touch-action': 'manipulation',
                    }}
                    aria-label="Create new collection"
                  >
                    <Plus size={14} weight="bold" />
                  </button>
                </div>
                <Show when={collectionsOpen() && collections().length > 0}>
                  <div
                    style={{
                      padding: '0 16px 14px',
                      display: 'flex',
                      gap: '8px',
                      'flex-wrap': 'wrap',
                    }}
                  >
                    <For each={collections()}>
                      {(collection) => (
                        <button
                          onClick={() => {
                            haptics.light();
                            props.onTagClick?.(collection.name);
                          }}
                          style={{
                            display: 'flex',
                            'align-items': 'center',
                            gap: '6px',
                            padding: '6px 12px',
                            background: `${collection.color || TAG_TYPE_COLORS.collection}15`,
                            border: `1px solid ${collection.color || TAG_TYPE_COLORS.collection}30`,
                            'border-radius': tempoDesign.radius.md,
                            cursor: 'pointer',
                            color: collection.color || TAG_TYPE_COLORS.collection,
                            'font-size': tempoDesign.typography.sizes.sm,
                            'font-weight': tempoDesign.typography.weights.medium,
                            '-webkit-tap-highlight-color': 'transparent',
                            'touch-action': 'manipulation',
                          }}
                        >
                          #{collection.name}
                        </button>
                      )}
                    </For>
                  </div>
                </Show>
              </div>

              {/* Browse all tags link */}
              <Show when={totalTagCount() > 0}>
                <button
                  onClick={() => {
                    haptics.light();
                    props.onBrowseAllTags?.();
                  }}
                  style={{
                    display: 'flex',
                    'align-items': 'center',
                    'justify-content': 'center',
                    gap: '6px',
                    padding: '12px',
                    background: 'transparent',
                    border: 'none',
                    cursor: 'pointer',
                    color: tempoDesign.colors.primary,
                    'font-size': tempoDesign.typography.sizes.sm,
                    'font-weight': tempoDesign.typography.weights.medium,
                    '-webkit-tap-highlight-color': 'transparent',
                    'touch-action': 'manipulation',
                  }}
                >
                  <Tag size={14} />
                  Browse all {totalTagCount()} tags
                  <CaretRight size={14} />
                </button>
              </Show>
            </div>
          </Show>

          {/* ── Desktop: auto-fit grid ── */}
          <Show when={!isMobile()}>
            <Grid
              autoFit="280px"
              gap="lg"
              style={{
                padding: tempoDesign.spacing.md,
                background: tempoDesign.colors.secondary,
                'border-radius': tempoDesign.radius.lg,
              }}
            >
              {/* Compositions */}
              <div data-onboarding-id="tempo-ledger-compositions">
                <div
                  style={{
                    display: 'flex',
                    'align-items': 'center',
                    'justify-content': 'space-between',
                    'margin-bottom': tempoDesign.spacing.sm,
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      'align-items': 'center',
                      gap: tempoDesign.spacing.xs,
                    }}
                  >
                    <Stack size={14} color={TAG_TYPE_COLORS.composition} weight="duotone" />
                    <span
                      style={{
                        'font-size': tempoDesign.typography.sizes.xs,
                        'font-weight': tempoDesign.typography.weights.semibold,
                        color: tempoDesign.colors.mutedForeground,
                        'text-transform': 'uppercase',
                        'letter-spacing': '0.5px',
                      }}
                    >
                      Compositions
                    </span>
                  </div>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      props.onCreateComposition?.();
                    }}
                    style={{
                      display: 'flex',
                      'align-items': 'center',
                      'justify-content': 'center',
                      width: '20px',
                      height: '20px',
                      background: `${TAG_TYPE_COLORS.composition}20`,
                      border: `1px solid ${TAG_TYPE_COLORS.composition}40`,
                      'border-radius': tempoDesign.radius.sm,
                      cursor: 'pointer',
                      color: TAG_TYPE_COLORS.composition,
                      padding: 0,
                    }}
                    title="Create new composition"
                    aria-label="Create new composition"
                  >
                    <Plus size={12} weight="bold" />
                  </button>
                </div>
                <Show when={projects().length > 0}>
                  <div
                    style={{ display: 'flex', gap: tempoDesign.spacing.sm, 'flex-wrap': 'wrap' }}
                  >
                    <For each={projects()}>
                      {(project) => (
                        <button
                          onClick={() => props.onTagClick?.(project.name)}
                          style={{
                            display: 'flex',
                            'align-items': 'center',
                            gap: tempoDesign.spacing.xs,
                            padding: `${tempoDesign.spacing.xs} ${tempoDesign.spacing.md}`,
                            background: `${project.color || TAG_TYPE_COLORS.composition}15`,
                            border: `1px solid ${project.color || TAG_TYPE_COLORS.composition}30`,
                            'border-radius': tempoDesign.radius.md,
                            cursor: 'pointer',
                            color: project.color || TAG_TYPE_COLORS.composition,
                            'font-size': tempoDesign.typography.sizes.sm,
                            'font-weight': tempoDesign.typography.weights.medium,
                          }}
                        >
                          #{project.name}
                          <Show when={project.status}>
                            <span
                              style={{
                                width: '6px',
                                height: '6px',
                                'border-radius': tempoDesign.radius.full,
                                background: TAG_STATUS_CONFIG[project.status!].color,
                              }}
                            />
                          </Show>
                        </button>
                      )}
                    </For>
                  </div>
                </Show>
              </div>

              {/* Collections */}
              <div data-onboarding-id="tempo-ledger-collections">
                <div
                  style={{
                    display: 'flex',
                    'align-items': 'center',
                    'justify-content': 'space-between',
                    'margin-bottom': tempoDesign.spacing.sm,
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      'align-items': 'center',
                      gap: tempoDesign.spacing.xs,
                    }}
                  >
                    <Folder size={14} color={TAG_TYPE_COLORS.collection} weight="duotone" />
                    <span
                      style={{
                        'font-size': tempoDesign.typography.sizes.xs,
                        'font-weight': tempoDesign.typography.weights.semibold,
                        color: tempoDesign.colors.mutedForeground,
                        'text-transform': 'uppercase',
                        'letter-spacing': '0.5px',
                      }}
                    >
                      Collections
                    </span>
                  </div>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      props.onCreateCollection?.();
                    }}
                    style={{
                      display: 'flex',
                      'align-items': 'center',
                      'justify-content': 'center',
                      width: '20px',
                      height: '20px',
                      background: `${TAG_TYPE_COLORS.collection}20`,
                      border: `1px solid ${TAG_TYPE_COLORS.collection}40`,
                      'border-radius': tempoDesign.radius.sm,
                      cursor: 'pointer',
                      color: TAG_TYPE_COLORS.collection,
                      padding: 0,
                    }}
                    title="Create new collection"
                    aria-label="Create new collection"
                  >
                    <Plus size={12} weight="bold" />
                  </button>
                </div>
                <Show when={collections().length > 0}>
                  <div
                    style={{ display: 'flex', gap: tempoDesign.spacing.sm, 'flex-wrap': 'wrap' }}
                  >
                    <For each={collections()}>
                      {(collection) => (
                        <button
                          onClick={() => props.onTagClick?.(collection.name)}
                          style={{
                            display: 'flex',
                            'align-items': 'center',
                            gap: tempoDesign.spacing.xs,
                            padding: `${tempoDesign.spacing.xs} ${tempoDesign.spacing.md}`,
                            background: `${collection.color || TAG_TYPE_COLORS.collection}15`,
                            border: `1px solid ${collection.color || TAG_TYPE_COLORS.collection}30`,
                            'border-radius': tempoDesign.radius.md,
                            cursor: 'pointer',
                            color: collection.color || TAG_TYPE_COLORS.collection,
                            'font-size': tempoDesign.typography.sizes.sm,
                            'font-weight': tempoDesign.typography.weights.medium,
                          }}
                        >
                          #{collection.name}
                        </button>
                      )}
                    </For>
                  </div>
                </Show>
              </div>

              {/* Pinned Tags */}
              <Show when={pinnedTags().length > 0}>
                <div data-onboarding-id="tempo-ledger-pinned-tags">
                  <div
                    style={{
                      display: 'flex',
                      'align-items': 'center',
                      gap: tempoDesign.spacing.xs,
                      'margin-bottom': tempoDesign.spacing.sm,
                    }}
                  >
                    <Star size={14} color={TAG_TYPE_COLORS.tag} weight="fill" />
                    <span
                      style={{
                        'font-size': tempoDesign.typography.sizes.xs,
                        'font-weight': tempoDesign.typography.weights.semibold,
                        color: tempoDesign.colors.mutedForeground,
                        'text-transform': 'uppercase',
                        'letter-spacing': '0.5px',
                      }}
                    >
                      Pinned Tags
                    </span>
                  </div>
                  <div
                    style={{ display: 'flex', gap: tempoDesign.spacing.sm, 'flex-wrap': 'wrap' }}
                  >
                    <For each={pinnedTags()}>
                      {(tag) => (
                        <button
                          onClick={() => props.onTagClick?.(tag.tagName)}
                          style={{
                            display: 'flex',
                            'align-items': 'center',
                            gap: tempoDesign.spacing.xs,
                            padding: `${tempoDesign.spacing.xs} ${tempoDesign.spacing.md}`,
                            background: `${TAG_TYPE_COLORS.tag}15`,
                            border: `1px solid ${TAG_TYPE_COLORS.tag}30`,
                            'border-radius': tempoDesign.radius.md,
                            cursor: 'pointer',
                            color: TAG_TYPE_COLORS.tag,
                            'font-size': tempoDesign.typography.sizes.sm,
                            'font-weight': tempoDesign.typography.weights.medium,
                          }}
                        >
                          #{tag.tagName}
                          <span
                            style={{ 'font-size': tempoDesign.typography.sizes.xs, opacity: 0.7 }}
                          >
                            ({tag.entryCount})
                          </span>
                        </button>
                      )}
                    </For>
                  </div>
                </div>
              </Show>

              {/* Browse All Tags */}
              <Show when={totalTagCount() > 0}>
                <div
                  style={{
                    display: 'flex',
                    'justify-content': 'flex-end',
                    'grid-column': '1 / -1',
                  }}
                >
                  <button
                    onClick={() => props.onBrowseAllTags?.()}
                    style={{
                      display: 'flex',
                      'align-items': 'center',
                      gap: tempoDesign.spacing.xs,
                      padding: `${tempoDesign.spacing.xs} ${tempoDesign.spacing.sm}`,
                      background: 'transparent',
                      border: 'none',
                      cursor: 'pointer',
                      color: tempoDesign.colors.primary,
                      'font-size': tempoDesign.typography.sizes.sm,
                      'font-weight': tempoDesign.typography.weights.medium,
                    }}
                  >
                    <Tag size={14} />
                    Browse all {totalTagCount()} tags
                    <CaretRight size={14} />
                  </button>
                </div>
              </Show>
            </Grid>
          </Show>
        </Show>

        {/* Temporal Organization View */}
        <Show when={viewMode() === 'temporal'}>
          <TemporalOrganizationView
            entries={filteredEntries()}
            isLoading={isLoading()}
            refreshTrigger={props.refreshTrigger}
            onEntryClick={(entryId) => navigate({ to: `/tempo/ledger/${entryId}` })}
          />
        </Show>

        {/* List/Grid Views */}
        <Show when={viewMode() !== 'temporal'}>
          {/* Loading State */}
          <Show when={isLoading()}>
            <div
              style={{
                padding: tempoDesign.spacing['2xl'],
                'text-align': 'center',
                color: tempoDesign.colors.mutedForeground,
              }}
            >
              Loading entries...
            </div>
          </Show>

          {/* Empty State - enhanced with onboarding */}
          <Show when={!isLoading() && filteredEntries().length === 0}>
            {(() => {
              const onboarding = useOnboarding();
              const isFilteredEmpty = () => !!(searchQuery() || filter() !== 'all');
              const showHint = () =>
                !isFilteredEmpty() && (onboarding?.shouldShowHint('ledger') ?? false);
              return (
                <Show
                  when={showHint()}
                  fallback={
                    <div
                      style={{
                        padding: tempoDesign.spacing['3xl'],
                        'text-align': 'center',
                        background: tempoDesign.colors.card,
                        border: `1px solid ${tempoDesign.colors.cardBorder}`,
                        'border-radius': tempoDesign.radius.lg,
                      }}
                    >
                      <FunnelSimple
                        size={48}
                        color={tempoDesign.colors.mutedForeground}
                        style={{ 'margin-bottom': tempoDesign.spacing.md }}
                      />
                      <h3
                        style={{
                          margin: `0 0 ${tempoDesign.spacing.sm}`,
                          'font-size': tempoDesign.typography.sizes.lg,
                          'font-weight': tempoDesign.typography.weights.medium,
                          color: tempoDesign.colors.foreground,
                        }}
                      >
                        {isFilteredEmpty() ? 'No matches found' : 'No entries yet'}
                      </h3>
                      <p
                        style={{
                          margin: 0,
                          'font-size': tempoDesign.typography.sizes.sm,
                          color: tempoDesign.colors.mutedForeground,
                        }}
                      >
                        {isFilteredEmpty()
                          ? 'Try adjusting your search or filter'
                          : 'Create your first entry to start tracking'}
                      </p>
                      <Show when={!isFilteredEmpty()}>
                        <Button
                          variant="default"
                          onClick={props.onCreateEntry}
                          style={{ 'margin-top': tempoDesign.spacing.lg }}
                        >
                          <Plus size={16} weight="bold" />
                          <span>Create Entry</span>
                        </Button>
                      </Show>
                    </div>
                  }
                >
                  <ContextualHint
                    title="No Entries Yet"
                    description="The Ledger tracks people, projects, and things in your world. Create entries here, then use @mentions in tasks to build connections automatically."
                    icon={() => () => (
                      <FunnelSimple size={28} weight="duotone" color={tempoDesign.colors.primary} />
                    )}
                    ctaLabel="Create Entry"
                    onCtaClick={() => props.onCreateEntry?.()}
                    onDismiss={() => onboarding?.dismissStep(TEMPO_STEPS.LEDGER_EMPTY_HINT)}
                    showSkipAll={true}
                    onSkipAll={() => onboarding?.skipAll()}
                  />
                </Show>
              );
            })()}
          </Show>

          {/* Due Check-Ins Section */}
          <Show when={!isLoading() && dueEntries().length > 0}>
            <div>
              <h3
                style={{
                  margin: `0 0 ${tempoDesign.spacing.md}`,
                  'font-size': tempoDesign.typography.sizes.sm,
                  'font-weight': tempoDesign.typography.weights.semibold,
                  color: tempoDesign.colors.destructive,
                  'text-transform': 'uppercase',
                  'letter-spacing': '0.05em',
                }}
              >
                Check-ins Due ({dueEntries().length})
              </h3>
              <div
                style={{
                  display: viewMode() === 'grid' ? 'grid' : 'flex',
                  'grid-template-columns':
                    viewMode() === 'grid' ? 'repeat(auto-fill, minmax(320px, 1fr))' : undefined,
                  'flex-direction': viewMode() === 'list' ? 'column' : undefined,
                  gap: tempoDesign.spacing.md,
                }}
              >
                <For each={dueEntries()}>
                  {(entry) => (
                    <LedgerEntryCard
                      entry={entry}
                      taskCount={getTaskCount()(entry.id)}
                      linkCount={getLinkCount()(entry.id)}
                      onClick={() => handleEntryClick(entry)}
                      compact={viewMode() === 'list'}
                      selectionMode={selectionMode()}
                      isSelected={isEntrySelected(entry.id)}
                      onToggleSelect={() => toggleEntrySelection(entry.id)}
                      onToggleFavorite={() => handleToggleFavorite(entry.id)}
                    />
                  )}
                </For>
              </div>
            </div>
          </Show>

          {/* All Entries Section */}
          <Show when={!isLoading() && otherEntries().length > 0}>
            <div>
              <Show when={dueEntries().length > 0}>
                <h3
                  style={{
                    margin: `0 0 ${tempoDesign.spacing.md}`,
                    'font-size': tempoDesign.typography.sizes.sm,
                    'font-weight': tempoDesign.typography.weights.semibold,
                    color: tempoDesign.colors.mutedForeground,
                    'text-transform': 'uppercase',
                    'letter-spacing': '0.05em',
                  }}
                >
                  All Entries ({otherEntries().length})
                </h3>
              </Show>
              {/* Use virtual scrolling for large lists (>20 items), regular rendering for small lists */}
              <Show
                when={otherEntries().length > 20}
                fallback={
                  <div
                    style={{
                      display: viewMode() === 'grid' ? 'grid' : 'flex',
                      'grid-template-columns':
                        viewMode() === 'grid' ? 'repeat(auto-fill, minmax(320px, 1fr))' : undefined,
                      'flex-direction': viewMode() === 'list' ? 'column' : undefined,
                      gap: tempoDesign.spacing.md,
                    }}
                  >
                    <For each={otherEntries()}>
                      {(entry) => (
                        <LedgerEntryCard
                          entry={entry}
                          taskCount={getTaskCount()(entry.id)}
                          linkCount={getLinkCount()(entry.id)}
                          onClick={() => handleEntryClick(entry)}
                          compact={viewMode() === 'list'}
                          selectionMode={selectionMode()}
                          isSelected={isEntrySelected(entry.id)}
                          onToggleSelect={() => toggleEntrySelection(entry.id)}
                          onToggleFavorite={() => handleToggleFavorite(entry.id)}
                        />
                      )}
                    </For>
                  </div>
                }
              >
                <VirtualList
                  items={otherEntries()}
                  itemHeight={viewMode() === 'list' ? (isMobile() ? 76 : 56) : 144}
                  overscan={5}
                  style={{
                    height: '600px',
                  }}
                  renderItem={(entry) => (
                    <div
                      style={{
                        padding:
                          viewMode() === 'list'
                            ? isMobile()
                              ? '0 0 8px 0'
                              : '0 0 4px 0'
                            : `0 0 ${tempoDesign.spacing.md} 0`,
                      }}
                    >
                      <LedgerEntryCard
                        entry={entry}
                        taskCount={getTaskCount()(entry.id)}
                        linkCount={getLinkCount()(entry.id)}
                        onClick={() => handleEntryClick(entry)}
                        compact={viewMode() === 'list'}
                        selectionMode={selectionMode()}
                        isSelected={isEntrySelected(entry.id)}
                        onToggleSelect={() => toggleEntrySelection(entry.id)}
                        onToggleFavorite={() => handleToggleFavorite(entry.id)}
                      />
                    </div>
                  )}
                />
              </Show>
            </div>
          </Show>
        </Show>
      </div>

      {/* Bulk Actions Bar - shown when items are selected */}
      <Show when={selectionMode() && selectedCount() > 0}>
        <BulkActionsBar
          selectedCount={selectedCount()}
          totalCount={filteredEntries().length}
          onSelectAll={selectAll}
          onClearSelection={toggleSelectionMode}
          onAddTags={openAddTagModal}
          onRemoveTags={openRemoveTagModal}
          onChangeStatus={openStatusModal}
          onLinkToEntry={openLinkModal}
        />
      </Show>

      {/* Mobile "More" bottom sheet — Import, Sort, View, Archive, Select */}
      <Show when={isMobile()}>
        <MobileBottomSheet
          isOpen={showMobileMoreSheet()}
          onClose={() => setShowMobileMoreSheet(false)}
          title="More Options"
        >
          <div style={{ display: 'flex', 'flex-direction': 'column', gap: '4px' }}>
            {/* Import */}
            <button
              type="button"
              onClick={() => {
                haptics.light();
                setShowMobileMoreSheet(false);
                props.onImport?.();
              }}
              style={{
                display: 'flex',
                'align-items': 'center',
                gap: '14px',
                width: '100%',
                padding: '16px',
                background: 'transparent',
                border: 'none',
                'border-radius': tempoDesign.radius.md,
                color: tempoDesign.colors.foreground,
                'font-size': tempoDesign.typography.sizes.base,
                cursor: 'pointer',
                'text-align': 'left',
                '-webkit-tap-highlight-color': 'transparent',
                'touch-action': 'manipulation',
              }}
            >
              <Upload size={20} color={tempoDesign.colors.mutedForeground} />
              Import entries
            </button>

            <div
              style={{ height: '1px', background: tempoDesign.colors.border, margin: '4px 0' }}
            />

            {/* Sort options */}
            <div
              style={{
                padding: '8px 16px 4px',
                'font-size': tempoDesign.typography.sizes.xs,
                color: tempoDesign.colors.mutedForeground,
                'text-transform': 'uppercase',
                'letter-spacing': '0.5px',
              }}
            >
              Sort
            </div>
            <For each={SORT_OPTIONS}>
              {(option) => (
                <button
                  type="button"
                  onClick={() => {
                    haptics.selection();
                    setSortMode(option.value);
                    setShowMobileMoreSheet(false);
                  }}
                  style={{
                    display: 'flex',
                    'align-items': 'center',
                    'justify-content': 'space-between',
                    width: '100%',
                    padding: '14px 16px',
                    background:
                      sortMode() === option.value
                        ? `${tempoDesign.colors.primary}15`
                        : 'transparent',
                    border: 'none',
                    'border-radius': tempoDesign.radius.md,
                    color:
                      sortMode() === option.value
                        ? tempoDesign.colors.primary
                        : tempoDesign.colors.foreground,
                    'font-size': tempoDesign.typography.sizes.base,
                    'font-weight':
                      sortMode() === option.value
                        ? tempoDesign.typography.weights.semibold
                        : tempoDesign.typography.weights.normal,
                    cursor: 'pointer',
                    'text-align': 'left',
                    '-webkit-tap-highlight-color': 'transparent',
                    'touch-action': 'manipulation',
                  }}
                >
                  {option.label}
                  <Show when={sortMode() === option.value}>
                    <span style={{ color: tempoDesign.colors.primary, 'font-size': '18px' }}>
                      ✓
                    </span>
                  </Show>
                </button>
              )}
            </For>

            <div
              style={{ height: '1px', background: tempoDesign.colors.border, margin: '4px 0' }}
            />

            {/* View mode */}
            <div
              style={{
                padding: '8px 16px 4px',
                'font-size': tempoDesign.typography.sizes.xs,
                color: tempoDesign.colors.mutedForeground,
                'text-transform': 'uppercase',
                'letter-spacing': '0.5px',
              }}
            >
              View
            </div>
            <For
              each={
                [
                  ['list', 'List', ListBullets],
                  ['grid', 'Grid', SquaresFour],
                  ['temporal', 'Timeline', Clock],
                ] as const
              }
            >
              {([mode, label, Icon]) => (
                <button
                  type="button"
                  onClick={() => {
                    haptics.selection();
                    setViewMode(mode);
                    setShowMobileMoreSheet(false);
                  }}
                  style={{
                    display: 'flex',
                    'align-items': 'center',
                    gap: '14px',
                    width: '100%',
                    padding: '14px 16px',
                    background:
                      viewMode() === mode ? `${tempoDesign.colors.primary}15` : 'transparent',
                    border: 'none',
                    'border-radius': tempoDesign.radius.md,
                    color:
                      viewMode() === mode
                        ? tempoDesign.colors.primary
                        : tempoDesign.colors.foreground,
                    'font-size': tempoDesign.typography.sizes.base,
                    'font-weight':
                      viewMode() === mode
                        ? tempoDesign.typography.weights.semibold
                        : tempoDesign.typography.weights.normal,
                    cursor: 'pointer',
                    'text-align': 'left',
                    '-webkit-tap-highlight-color': 'transparent',
                    'touch-action': 'manipulation',
                  }}
                >
                  <Icon
                    size={20}
                    color={
                      viewMode() === mode
                        ? tempoDesign.colors.primary
                        : tempoDesign.colors.mutedForeground
                    }
                  />
                  {label}
                </button>
              )}
            </For>

            <div
              style={{ height: '1px', background: tempoDesign.colors.border, margin: '4px 0' }}
            />

            {/* Archive toggle */}
            <button
              type="button"
              onClick={() => {
                haptics.light();
                setShowArchived(!showArchived());
                setShowMobileMoreSheet(false);
              }}
              style={{
                display: 'flex',
                'align-items': 'center',
                gap: '14px',
                width: '100%',
                padding: '16px',
                background: showArchived() ? `${tempoDesign.colors.primary}15` : 'transparent',
                border: 'none',
                'border-radius': tempoDesign.radius.md,
                color: showArchived() ? tempoDesign.colors.primary : tempoDesign.colors.foreground,
                'font-size': tempoDesign.typography.sizes.base,
                'font-weight': showArchived()
                  ? tempoDesign.typography.weights.semibold
                  : tempoDesign.typography.weights.normal,
                cursor: 'pointer',
                'text-align': 'left',
                '-webkit-tap-highlight-color': 'transparent',
                'touch-action': 'manipulation',
              }}
            >
              <Archive
                size={20}
                color={
                  showArchived() ? tempoDesign.colors.primary : tempoDesign.colors.mutedForeground
                }
                weight={showArchived() ? 'fill' : 'regular'}
              />
              {showArchived() ? 'Hide archived' : 'Show archived'}
            </button>

            {/* Select mode toggle */}
            <Show when={viewMode() !== 'temporal'}>
              <button
                type="button"
                onClick={() => {
                  haptics.medium();
                  toggleSelectionMode();
                  setShowMobileMoreSheet(false);
                }}
                style={{
                  display: 'flex',
                  'align-items': 'center',
                  gap: '14px',
                  width: '100%',
                  padding: '16px',
                  background: selectionMode() ? `${tempoDesign.colors.primary}15` : 'transparent',
                  border: 'none',
                  'border-radius': tempoDesign.radius.md,
                  color: selectionMode()
                    ? tempoDesign.colors.primary
                    : tempoDesign.colors.foreground,
                  'font-size': tempoDesign.typography.sizes.base,
                  cursor: 'pointer',
                  'text-align': 'left',
                  '-webkit-tap-highlight-color': 'transparent',
                  'touch-action': 'manipulation',
                }}
              >
                <CheckSquare
                  size={20}
                  color={
                    selectionMode()
                      ? tempoDesign.colors.primary
                      : tempoDesign.colors.mutedForeground
                  }
                  weight={selectionMode() ? 'fill' : 'regular'}
                />
                {selectionMode() ? 'Exit select mode' : 'Select entries'}
              </button>
            </Show>
          </div>
        </MobileBottomSheet>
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
  );
};
