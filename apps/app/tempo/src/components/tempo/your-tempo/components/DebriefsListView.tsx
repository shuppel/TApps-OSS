/**
 * Debriefs List View Component
 *
 * Full list view for session debriefs with filtering capabilities:
 * - Date range filtering (today, this week, this month, custom)
 * - Tag filtering (multi-select)
 * - Rating/productivity filtering (min threshold)
 * - Sentiment filtering
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Component, createSignal, createMemo, For, Show, onMount, JSX } from 'solid-js';
import {
  CalendarBlank,
  Funnel,
  Tag,
  CaretDown,
  X,
  MagnifyingGlass,
  SortAscending,
  SortDescending,
  CaretRight,
  FileText,
  ArrowLeft,
} from 'phosphor-solid';
import { tempoDesign } from '../../theme/tempo-design';
import { Button } from '../../ui/button';
import { logger } from '@shared/auth';
import { YourTempoStorageService } from '../services/your-tempo-storage.service';
import { StatementViewer } from './StatementViewer';
import type { SessionDebrief, SentimentLevel } from '../types';
import { JOURNAL_SECTION_CONFIG } from '../types';
import { formatLocalDate, parseLocalDate } from '../../lib/date-utils';

const log = logger.create('DebriefsListView');

// ============================================================================
// TYPES
// ============================================================================

type DateRangePreset = 'all' | 'today' | 'week' | 'month' | 'quarter' | 'custom';

type SortField = 'date' | 'productivity' | 'satisfaction';
type SortDirection = 'asc' | 'desc';

interface DateRange {
  start: string;
  end: string;
}

interface Filters {
  dateRange: DateRangePreset;
  customDateRange?: DateRange;
  tags: string[];
  minProductivity: number | null;
  minSatisfaction: number | null;
  sentiment: SentimentLevel | null;
  searchQuery: string;
}

// ============================================================================
// HELPER FUNCTIONS
// ============================================================================

function getDateRangeForPreset(preset: DateRangePreset): DateRange | null {
  const today = new Date();
  const todayStr = formatLocalDate(today);

  switch (preset) {
    case 'all':
      return null;

    case 'today':
      return { start: todayStr, end: todayStr };

    case 'week': {
      const dayOfWeek = today.getDay();
      const monday = new Date(today);
      monday.setDate(today.getDate() - dayOfWeek + (dayOfWeek === 0 ? -6 : 1));
      return { start: formatLocalDate(monday), end: todayStr };
    }

    case 'month': {
      const monthStart = new Date(today.getFullYear(), today.getMonth(), 1);
      return { start: formatLocalDate(monthStart), end: todayStr };
    }

    case 'quarter': {
      const quarterMonth = Math.floor(today.getMonth() / 3) * 3;
      const quarterStart = new Date(today.getFullYear(), quarterMonth, 1);
      return { start: formatLocalDate(quarterStart), end: todayStr };
    }

    case 'custom':
      return null; // Custom range handled separately
  }
}

function formatDateDisplay(dateStr: string): string {
  const date = parseLocalDate(dateStr);
  const today = new Date();
  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);

  if (formatLocalDate(today) === dateStr) {
    return 'Today';
  }
  if (formatLocalDate(yesterday) === dateStr) {
    return 'Yesterday';
  }

  return date.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
}

function getRatingColor(value: number): string {
  if (value <= 3) return tempoDesign.colors.destructive;
  if (value <= 5) return tempoDesign.colors.amber[600];
  if (value <= 7) return tempoDesign.colors.amber[200];
  return tempoDesign.colors.frog;
}

function getSentimentLabel(sentiment: SentimentLevel): string {
  const labels: Record<SentimentLevel, string> = {
    very_negative: 'Very Negative',
    negative: 'Negative',
    neutral: 'Neutral',
    positive: 'Positive',
    very_positive: 'Very Positive',
  };
  return labels[sentiment];
}

function getSentimentColor(sentiment: SentimentLevel): string {
  switch (sentiment) {
    case 'very_negative':
      return tempoDesign.colors.destructive;
    case 'negative':
      return tempoDesign.colors.amber[600];
    case 'neutral':
      return tempoDesign.colors.mutedForeground;
    case 'positive':
      return tempoDesign.colors.primary;
    case 'very_positive':
      return tempoDesign.colors.frog;
  }
}

// ============================================================================
// FILTER DROPDOWN COMPONENT
// ============================================================================

interface FilterDropdownProps {
  isOpen: boolean;
  onClose: () => void;
  children: JSX.Element;
  title: string;
}

const FilterDropdown: Component<FilterDropdownProps> = (props) => {
  return (
    <Show when={props.isOpen}>
      <div
        style={{
          position: 'absolute',
          top: '100%',
          left: '0',
          'margin-top': '8px',
          background: tempoDesign.colors.card,
          border: `1px solid ${tempoDesign.colors.border}`,
          'border-radius': tempoDesign.radius.lg,
          'box-shadow': tempoDesign.shadows.lg,
          'min-width': '280px',
          'z-index': 100,
          overflow: 'hidden',
        }}
      >
        <div
          style={{
            padding: '12px 16px',
            'border-bottom': `1px solid ${tempoDesign.colors.border}`,
            display: 'flex',
            'align-items': 'center',
            'justify-content': 'space-between',
          }}
        >
          <span
            style={{
              'font-size': tempoDesign.typography.sizes.sm,
              'font-weight': tempoDesign.typography.weights.medium,
              color: tempoDesign.colors.foreground,
            }}
          >
            {props.title}
          </span>
          <button
            type="button"
            onClick={props.onClose}
            style={{
              background: 'none',
              border: 'none',
              cursor: 'pointer',
              padding: '4px',
              color: tempoDesign.colors.mutedForeground,
            }}
          >
            <X size={14} />
          </button>
        </div>
        <div style={{ padding: '12px 16px', 'max-height': '300px', 'overflow-y': 'auto' }}>
          {props.children}
        </div>
      </div>
    </Show>
  );
};

// ============================================================================
// DEBRIEF LIST ITEM COMPONENT
// ============================================================================

interface DebriefListItemProps {
  debrief: SessionDebrief;
  onClick: () => void;
}

const DebriefListItem: Component<DebriefListItemProps> = (props) => {
  const journalPreview = createMemo(() => {
    const firstSection = props.debrief.journal[0];
    if (!firstSection) return null;

    const label = JOURNAL_SECTION_CONFIG[firstSection.type].label.replace('?', '');
    const preview =
      firstSection.content.length > 120
        ? firstSection.content.substring(0, 120) + '...'
        : firstSection.content;

    return { label, preview };
  });

  const sentiment = () => props.debrief.extracted.sentiment;

  return (
    <button
      type="button"
      onClick={props.onClick}
      style={{
        display: 'flex',
        'flex-direction': 'column',
        gap: '12px',
        padding: '16px 20px',
        background: tempoDesign.colors.card,
        border: `1px solid ${tempoDesign.colors.border}`,
        'border-radius': tempoDesign.radius.lg,
        cursor: 'pointer',
        'text-align': 'left',
        width: '100%',
        transition: 'all 0.15s ease',
      }}
      onMouseEnter={(e) => {
        e.currentTarget.style.background = tempoDesign.colors.muted;
        e.currentTarget.style.borderColor = tempoDesign.colors.primary + '40';
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.background = tempoDesign.colors.card;
        e.currentTarget.style.borderColor = tempoDesign.colors.border;
      }}
    >
      {/* Top Row: Date, Ratings, Sentiment */}
      <div
        style={{
          display: 'flex',
          'align-items': 'center',
          'justify-content': 'space-between',
          width: '100%',
        }}
      >
        <div style={{ display: 'flex', 'align-items': 'center', gap: '16px' }}>
          {/* Date */}
          <div
            style={{
              'font-size': tempoDesign.typography.sizes.sm,
              'font-weight': tempoDesign.typography.weights.medium,
              color: tempoDesign.colors.foreground,
              'min-width': '100px',
            }}
          >
            {formatDateDisplay(props.debrief.sessionDate)}
          </div>

          {/* Ratings */}
          <div style={{ display: 'flex', gap: '16px' }}>
            <div style={{ 'text-align': 'center' }}>
              <div
                style={{
                  'font-size': tempoDesign.typography.sizes.lg,
                  'font-weight': tempoDesign.typography.weights.bold,
                  color: getRatingColor(props.debrief.ratings.productivity),
                }}
              >
                {props.debrief.ratings.productivity}
              </div>
              <div
                style={{
                  'font-size': '10px',
                  color: tempoDesign.colors.mutedForeground,
                  'text-transform': 'uppercase',
                  'letter-spacing': '0.5px',
                }}
              >
                Productivity
              </div>
            </div>
            <div style={{ 'text-align': 'center' }}>
              <div
                style={{
                  'font-size': tempoDesign.typography.sizes.lg,
                  'font-weight': tempoDesign.typography.weights.bold,
                  color: getRatingColor(props.debrief.ratings.satisfaction),
                }}
              >
                {props.debrief.ratings.satisfaction}
              </div>
              <div
                style={{
                  'font-size': '10px',
                  color: tempoDesign.colors.mutedForeground,
                  'text-transform': 'uppercase',
                  'letter-spacing': '0.5px',
                }}
              >
                Satisfaction
              </div>
            </div>
            <div style={{ 'text-align': 'center' }}>
              <div
                style={{
                  'font-size': tempoDesign.typography.sizes.lg,
                  'font-weight': tempoDesign.typography.weights.bold,
                  color: getRatingColor(props.debrief.ratings.focus),
                }}
              >
                {props.debrief.ratings.focus}
              </div>
              <div
                style={{
                  'font-size': '10px',
                  color: tempoDesign.colors.mutedForeground,
                  'text-transform': 'uppercase',
                  'letter-spacing': '0.5px',
                }}
              >
                Focus
              </div>
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', 'align-items': 'center', gap: '12px' }}>
          {/* Sentiment badge */}
          <Show when={sentiment()}>
            <span
              style={{
                'font-size': '11px',
                padding: '4px 8px',
                background: getSentimentColor(sentiment()!.overall) + '15',
                color: getSentimentColor(sentiment()!.overall),
                'border-radius': tempoDesign.radius.full,
                'font-weight': tempoDesign.typography.weights.medium,
              }}
            >
              {getSentimentLabel(sentiment()!.overall)}
            </span>
          </Show>

          <CaretRight size={16} color={tempoDesign.colors.mutedForeground} />
        </div>
      </div>

      {/* Journal Preview */}
      <Show when={journalPreview()}>
        <div style={{ 'padding-left': '116px' }}>
          <div
            style={{
              'font-size': tempoDesign.typography.sizes.xs,
              color: tempoDesign.colors.mutedForeground,
              'margin-bottom': '4px',
            }}
          >
            {journalPreview()!.label}
          </div>
          <div
            style={{
              'font-size': tempoDesign.typography.sizes.sm,
              color: tempoDesign.colors.foreground,
              'line-height': '1.5',
            }}
          >
            {journalPreview()!.preview}
          </div>
        </div>
      </Show>

      {/* Tags */}
      <Show when={props.debrief.extracted.tags.length > 0}>
        <div
          style={{
            display: 'flex',
            gap: '6px',
            'flex-wrap': 'wrap',
            'padding-left': '116px',
          }}
        >
          <For each={props.debrief.extracted.tags.slice(0, 5)}>
            {(tag) => (
              <span
                style={{
                  'font-size': '11px',
                  padding: '3px 8px',
                  background: tempoDesign.colors.secondary,
                  'border-radius': tempoDesign.radius.full,
                  color: tempoDesign.colors.secondaryForeground,
                }}
              >
                #{tag.name}
              </span>
            )}
          </For>
          <Show when={props.debrief.extracted.tags.length > 5}>
            <span
              style={{
                'font-size': '11px',
                padding: '3px 8px',
                color: tempoDesign.colors.mutedForeground,
              }}
            >
              +{props.debrief.extracted.tags.length - 5} more
            </span>
          </Show>
        </div>
      </Show>
    </button>
  );
};

// ============================================================================
// MAIN COMPONENT
// ============================================================================

export interface DebriefsListViewProps {
  onBack?: () => void;
}

export const DebriefsListView: Component<DebriefsListViewProps> = (props) => {
  // Data
  const [debriefs, setDebriefs] = createSignal<SessionDebrief[]>([]);
  const [allTags, setAllTags] = createSignal<Array<{ tag: string; count: number }>>([]);
  const [isLoading, setIsLoading] = createSignal(true);

  // Filters
  const [filters, setFilters] = createSignal<Filters>({
    dateRange: 'all',
    tags: [],
    minProductivity: null,
    minSatisfaction: null,
    sentiment: null,
    searchQuery: '',
  });

  // Sort
  const [sortField, setSortField] = createSignal<SortField>('date');
  const [sortDirection, setSortDirection] = createSignal<SortDirection>('desc');

  // Dropdowns
  const [showDateFilter, setShowDateFilter] = createSignal(false);
  const [showTagFilter, setShowTagFilter] = createSignal(false);
  const [showRatingFilter, setShowRatingFilter] = createSignal(false);

  // Selected debrief for statement view
  const [selectedStatementDate, setSelectedStatementDate] = createSignal<string | null>(null);

  // Custom date range inputs
  const [customStartDate, setCustomStartDate] = createSignal('');
  const [customEndDate, setCustomEndDate] = createSignal('');

  // Load data
  onMount(() => {
    loadData();
  });

  const loadData = () => {
    setIsLoading(true);
    try {
      const allDebriefs = YourTempoStorageService.getAllDebriefs();
      setDebriefs(allDebriefs);
      setAllTags(YourTempoStorageService.getAllTags());
      log.info('Loaded debriefs for list view', { count: allDebriefs.length });
    } finally {
      setIsLoading(false);
    }
  };

  // Filtered and sorted debriefs
  const filteredDebriefs = createMemo(() => {
    let result = [...debriefs()];
    const f = filters();

    // Date range filter
    if (f.dateRange !== 'all') {
      let range: DateRange | null = null;

      if (f.dateRange === 'custom' && f.customDateRange) {
        range = f.customDateRange;
      } else {
        range = getDateRangeForPreset(f.dateRange);
      }

      if (range) {
        result = result.filter((d) => d.sessionDate >= range!.start && d.sessionDate <= range!.end);
      }
    }

    // Tag filter (AND logic - must have ALL selected tags)
    if (f.tags.length > 0) {
      result = result.filter((d) => {
        const debriefTags = d.extracted.tags.map((t) => t.name.toLowerCase());
        return f.tags.every((tag) => debriefTags.includes(tag.toLowerCase()));
      });
    }

    // Min productivity filter
    if (f.minProductivity !== null) {
      result = result.filter((d) => d.ratings.productivity >= f.minProductivity!);
    }

    // Min satisfaction filter
    if (f.minSatisfaction !== null) {
      result = result.filter((d) => d.ratings.satisfaction >= f.minSatisfaction!);
    }

    // Sentiment filter
    if (f.sentiment !== null) {
      result = result.filter((d) => d.extracted.sentiment?.overall === f.sentiment);
    }

    // Search query (searches journal content)
    if (f.searchQuery.trim()) {
      const query = f.searchQuery.toLowerCase();
      result = result.filter((d) => {
        // Search in journal content
        const journalMatch = d.journal.some((j) => j.content.toLowerCase().includes(query));
        // Search in tags
        const tagMatch = d.extracted.tags.some((t) => t.name.toLowerCase().includes(query));
        // Search in date
        const dateMatch = d.sessionDate.includes(query);
        return journalMatch || tagMatch || dateMatch;
      });
    }

    // Sort
    const field = sortField();
    const direction = sortDirection();

    result.sort((a, b) => {
      let comparison = 0;

      switch (field) {
        case 'date':
          comparison = a.sessionDate.localeCompare(b.sessionDate);
          break;
        case 'productivity':
          comparison = a.ratings.productivity - b.ratings.productivity;
          break;
        case 'satisfaction':
          comparison = a.ratings.satisfaction - b.ratings.satisfaction;
          break;
      }

      return direction === 'desc' ? -comparison : comparison;
    });

    return result;
  });

  // Active filter count
  const activeFilterCount = createMemo(() => {
    const f = filters();
    let count = 0;
    if (f.dateRange !== 'all') count++;
    if (f.tags.length > 0) count++;
    if (f.minProductivity !== null) count++;
    if (f.minSatisfaction !== null) count++;
    if (f.sentiment !== null) count++;
    if (f.searchQuery.trim()) count++;
    return count;
  });

  // Handlers
  const handleDatePresetChange = (preset: DateRangePreset) => {
    setFilters((prev) => ({
      ...prev,
      dateRange: preset,
      customDateRange: undefined,
    }));
    if (preset !== 'custom') {
      setShowDateFilter(false);
    }
  };

  const handleCustomDateApply = () => {
    if (customStartDate() && customEndDate()) {
      setFilters((prev) => ({
        ...prev,
        dateRange: 'custom',
        customDateRange: {
          start: customStartDate(),
          end: customEndDate(),
        },
      }));
      setShowDateFilter(false);
    }
  };

  const handleTagToggle = (tag: string) => {
    setFilters((prev) => {
      const normalizedTag = tag.toLowerCase();
      const isSelected = prev.tags.includes(normalizedTag);
      return {
        ...prev,
        tags: isSelected
          ? prev.tags.filter((t) => t !== normalizedTag)
          : [...prev.tags, normalizedTag],
      };
    });
  };

  const handleClearTags = () => {
    setFilters((prev) => ({ ...prev, tags: [] }));
  };

  const handleRatingChange = (
    field: 'minProductivity' | 'minSatisfaction',
    value: number | null
  ) => {
    setFilters((prev) => ({ ...prev, [field]: value }));
  };

  const handleSortChange = (field: SortField) => {
    if (sortField() === field) {
      setSortDirection((prev) => (prev === 'desc' ? 'asc' : 'desc'));
    } else {
      setSortField(field);
      setSortDirection('desc');
    }
  };

  const handleClearAllFilters = () => {
    setFilters({
      dateRange: 'all',
      tags: [],
      minProductivity: null,
      minSatisfaction: null,
      sentiment: null,
      searchQuery: '',
    });
    setCustomStartDate('');
    setCustomEndDate('');
  };

  const handleDebriefClick = (debrief: SessionDebrief) => {
    setSelectedStatementDate(debrief.sessionDate);
  };

  const handleStatementBack = () => {
    setSelectedStatementDate(null);
    loadData(); // Refresh in case of edits
  };

  // Date preset labels
  const datePresetLabels: Record<DateRangePreset, string> = {
    all: 'All Time',
    today: 'Today',
    week: 'This Week',
    month: 'This Month',
    quarter: 'This Quarter',
    custom: 'Custom Range',
  };

  return (
    <>
      {/* Statement Viewer - shown when a debrief is selected */}
      <Show when={selectedStatementDate()}>
        <StatementViewer
          sessionDate={selectedStatementDate()!}
          onBack={handleStatementBack}
          onSaved={handleStatementBack}
        />
      </Show>

      {/* Main list view */}
      <Show when={!selectedStatementDate()}>
        <div style={{ display: 'flex', 'flex-direction': 'column', gap: '20px' }}>
          {/* Header */}
          <div
            style={{
              display: 'flex',
              'align-items': 'center',
              'justify-content': 'space-between',
            }}
          >
            <div style={{ display: 'flex', 'align-items': 'center', gap: '12px' }}>
              <Show when={props.onBack}>
                <Button variant="ghost" size="sm" onClick={props.onBack}>
                  <ArrowLeft size={16} />
                </Button>
              </Show>
              <div>
                <h2
                  style={{
                    'font-size': tempoDesign.typography.sizes.xl,
                    'font-weight': tempoDesign.typography.weights.semibold,
                    color: tempoDesign.colors.foreground,
                    margin: 0,
                  }}
                >
                  All Debriefs
                </h2>
                <p
                  style={{
                    'font-size': tempoDesign.typography.sizes.sm,
                    color: tempoDesign.colors.mutedForeground,
                    margin: '4px 0 0 0',
                  }}
                >
                  {filteredDebriefs().length} of {debriefs().length} debriefs
                  {activeFilterCount() > 0 && ` (${activeFilterCount()} filters active)`}
                </p>
              </div>
            </div>

            {/* Search */}
            <div
              style={{
                display: 'flex',
                'align-items': 'center',
                gap: '8px',
                padding: '8px 12px',
                background: tempoDesign.colors.muted,
                border: `1px solid ${tempoDesign.colors.border}`,
                'border-radius': tempoDesign.radius.md,
                'min-width': '250px',
              }}
            >
              <MagnifyingGlass size={16} color={tempoDesign.colors.mutedForeground} />
              <input
                type="text"
                placeholder="Search debriefs..."
                value={filters().searchQuery}
                onInput={(e) =>
                  setFilters((prev) => ({ ...prev, searchQuery: e.currentTarget.value }))
                }
                style={{
                  flex: 1,
                  background: 'transparent',
                  border: 'none',
                  outline: 'none',
                  'font-size': tempoDesign.typography.sizes.sm,
                  color: tempoDesign.colors.foreground,
                }}
              />
              <Show when={filters().searchQuery}>
                <button
                  type="button"
                  onClick={() => setFilters((prev) => ({ ...prev, searchQuery: '' }))}
                  style={{
                    background: 'none',
                    border: 'none',
                    cursor: 'pointer',
                    padding: '2px',
                    color: tempoDesign.colors.mutedForeground,
                  }}
                >
                  <X size={14} />
                </button>
              </Show>
            </div>
          </div>

          {/* Filter Bar */}
          <div
            style={{
              display: 'flex',
              'align-items': 'center',
              gap: '12px',
              'flex-wrap': 'wrap',
            }}
          >
            {/* Date Range Filter */}
            <div style={{ position: 'relative' }}>
              <button
                type="button"
                onClick={() => {
                  setShowDateFilter(!showDateFilter());
                  setShowTagFilter(false);
                  setShowRatingFilter(false);
                }}
                style={{
                  display: 'flex',
                  'align-items': 'center',
                  gap: '6px',
                  padding: '8px 12px',
                  background:
                    filters().dateRange !== 'all'
                      ? tempoDesign.colors.primary + '15'
                      : 'transparent',
                  border: `1px solid ${filters().dateRange !== 'all' ? tempoDesign.colors.primary : tempoDesign.colors.border}`,
                  'border-radius': tempoDesign.radius.md,
                  cursor: 'pointer',
                  'font-size': tempoDesign.typography.sizes.sm,
                  color:
                    filters().dateRange !== 'all'
                      ? tempoDesign.colors.primary
                      : tempoDesign.colors.foreground,
                }}
              >
                <CalendarBlank size={16} />
                {datePresetLabels[filters().dateRange]}
                <CaretDown size={12} />
              </button>

              <FilterDropdown
                isOpen={showDateFilter()}
                onClose={() => setShowDateFilter(false)}
                title="Date Range"
              >
                <div style={{ display: 'flex', 'flex-direction': 'column', gap: '4px' }}>
                  <For each={['all', 'today', 'week', 'month', 'quarter'] as DateRangePreset[]}>
                    {(preset) => (
                      <button
                        type="button"
                        onClick={() => handleDatePresetChange(preset)}
                        style={{
                          padding: '8px 12px',
                          background:
                            filters().dateRange === preset
                              ? tempoDesign.colors.primary + '15'
                              : 'transparent',
                          border: 'none',
                          'border-radius': tempoDesign.radius.sm,
                          cursor: 'pointer',
                          'text-align': 'left',
                          'font-size': tempoDesign.typography.sizes.sm,
                          color:
                            filters().dateRange === preset
                              ? tempoDesign.colors.primary
                              : tempoDesign.colors.foreground,
                        }}
                      >
                        {datePresetLabels[preset]}
                      </button>
                    )}
                  </For>

                  <div
                    style={{
                      'border-top': `1px solid ${tempoDesign.colors.border}`,
                      'margin-top': '8px',
                      'padding-top': '8px',
                    }}
                  >
                    <div
                      style={{
                        'font-size': tempoDesign.typography.sizes.xs,
                        color: tempoDesign.colors.mutedForeground,
                        'margin-bottom': '8px',
                      }}
                    >
                      Custom Range
                    </div>
                    <div style={{ display: 'flex', gap: '8px', 'margin-bottom': '8px' }}>
                      <input
                        type="date"
                        value={customStartDate()}
                        onInput={(e) => setCustomStartDate(e.currentTarget.value)}
                        style={{
                          flex: 1,
                          padding: '6px',
                          border: `1px solid ${tempoDesign.colors.border}`,
                          'border-radius': tempoDesign.radius.sm,
                          background: tempoDesign.colors.background,
                          color: tempoDesign.colors.foreground,
                          'font-size': tempoDesign.typography.sizes.sm,
                        }}
                      />
                      <input
                        type="date"
                        value={customEndDate()}
                        onInput={(e) => setCustomEndDate(e.currentTarget.value)}
                        style={{
                          flex: 1,
                          padding: '6px',
                          border: `1px solid ${tempoDesign.colors.border}`,
                          'border-radius': tempoDesign.radius.sm,
                          background: tempoDesign.colors.background,
                          color: tempoDesign.colors.foreground,
                          'font-size': tempoDesign.typography.sizes.sm,
                        }}
                      />
                    </div>
                    <Button
                      size="sm"
                      onClick={handleCustomDateApply}
                      disabled={!customStartDate() || !customEndDate()}
                      style={{ width: '100%' }}
                    >
                      Apply
                    </Button>
                  </div>
                </div>
              </FilterDropdown>
            </div>

            {/* Tag Filter */}
            <div style={{ position: 'relative' }}>
              <button
                type="button"
                onClick={() => {
                  setShowTagFilter(!showTagFilter());
                  setShowDateFilter(false);
                  setShowRatingFilter(false);
                }}
                style={{
                  display: 'flex',
                  'align-items': 'center',
                  gap: '6px',
                  padding: '8px 12px',
                  background:
                    filters().tags.length > 0 ? tempoDesign.colors.primary + '15' : 'transparent',
                  border: `1px solid ${filters().tags.length > 0 ? tempoDesign.colors.primary : tempoDesign.colors.border}`,
                  'border-radius': tempoDesign.radius.md,
                  cursor: 'pointer',
                  'font-size': tempoDesign.typography.sizes.sm,
                  color:
                    filters().tags.length > 0
                      ? tempoDesign.colors.primary
                      : tempoDesign.colors.foreground,
                }}
              >
                <Tag size={16} />
                {filters().tags.length > 0 ? `${filters().tags.length} tags` : 'Tags'}
                <CaretDown size={12} />
              </button>

              <FilterDropdown
                isOpen={showTagFilter()}
                onClose={() => setShowTagFilter(false)}
                title="Filter by Tags"
              >
                <Show
                  when={allTags().length > 0}
                  fallback={
                    <p
                      style={{
                        'font-size': tempoDesign.typography.sizes.sm,
                        color: tempoDesign.colors.mutedForeground,
                        margin: 0,
                      }}
                    >
                      No tags found
                    </p>
                  }
                >
                  <div style={{ display: 'flex', 'flex-direction': 'column', gap: '4px' }}>
                    <Show when={filters().tags.length > 0}>
                      <button
                        type="button"
                        onClick={handleClearTags}
                        style={{
                          padding: '6px 12px',
                          background: tempoDesign.colors.destructive + '15',
                          border: 'none',
                          'border-radius': tempoDesign.radius.sm,
                          cursor: 'pointer',
                          'font-size': tempoDesign.typography.sizes.xs,
                          color: tempoDesign.colors.destructive,
                          'margin-bottom': '8px',
                        }}
                      >
                        Clear all tags
                      </button>
                    </Show>
                    <For each={allTags().slice(0, 15)}>
                      {(tag) => {
                        const isSelected = () => filters().tags.includes(tag.tag.toLowerCase());
                        return (
                          <button
                            type="button"
                            onClick={() => handleTagToggle(tag.tag)}
                            style={{
                              display: 'flex',
                              'align-items': 'center',
                              'justify-content': 'space-between',
                              padding: '8px 12px',
                              background: isSelected()
                                ? tempoDesign.colors.primary + '15'
                                : 'transparent',
                              border: 'none',
                              'border-radius': tempoDesign.radius.sm,
                              cursor: 'pointer',
                              'text-align': 'left',
                              'font-size': tempoDesign.typography.sizes.sm,
                              color: isSelected()
                                ? tempoDesign.colors.primary
                                : tempoDesign.colors.foreground,
                            }}
                          >
                            <span>#{tag.tag}</span>
                            <span
                              style={{
                                'font-size': tempoDesign.typography.sizes.xs,
                                color: tempoDesign.colors.mutedForeground,
                              }}
                            >
                              {tag.count}
                            </span>
                          </button>
                        );
                      }}
                    </For>
                  </div>
                </Show>
              </FilterDropdown>
            </div>

            {/* Rating Filter */}
            <div style={{ position: 'relative' }}>
              <button
                type="button"
                onClick={() => {
                  setShowRatingFilter(!showRatingFilter());
                  setShowDateFilter(false);
                  setShowTagFilter(false);
                }}
                style={{
                  display: 'flex',
                  'align-items': 'center',
                  gap: '6px',
                  padding: '8px 12px',
                  background:
                    filters().minProductivity !== null || filters().minSatisfaction !== null
                      ? tempoDesign.colors.primary + '15'
                      : 'transparent',
                  border: `1px solid ${
                    filters().minProductivity !== null || filters().minSatisfaction !== null
                      ? tempoDesign.colors.primary
                      : tempoDesign.colors.border
                  }`,
                  'border-radius': tempoDesign.radius.md,
                  cursor: 'pointer',
                  'font-size': tempoDesign.typography.sizes.sm,
                  color:
                    filters().minProductivity !== null || filters().minSatisfaction !== null
                      ? tempoDesign.colors.primary
                      : tempoDesign.colors.foreground,
                }}
              >
                <Funnel size={16} />
                Ratings
                <CaretDown size={12} />
              </button>

              <FilterDropdown
                isOpen={showRatingFilter()}
                onClose={() => setShowRatingFilter(false)}
                title="Filter by Ratings"
              >
                <div style={{ display: 'flex', 'flex-direction': 'column', gap: '16px' }}>
                  <div>
                    <div
                      style={{
                        'font-size': tempoDesign.typography.sizes.xs,
                        color: tempoDesign.colors.mutedForeground,
                        'margin-bottom': '8px',
                      }}
                    >
                      Min Productivity:{' '}
                      {filters().minProductivity !== null ? filters().minProductivity : 'Any'}
                    </div>
                    <input
                      type="range"
                      min="1"
                      max="10"
                      value={filters().minProductivity ?? 1}
                      onInput={(e) => {
                        const val = parseInt(e.currentTarget.value);
                        handleRatingChange('minProductivity', val === 1 ? null : val);
                      }}
                      style={{ width: '100%' }}
                    />
                  </div>
                  <div>
                    <div
                      style={{
                        'font-size': tempoDesign.typography.sizes.xs,
                        color: tempoDesign.colors.mutedForeground,
                        'margin-bottom': '8px',
                      }}
                    >
                      Min Satisfaction:{' '}
                      {filters().minSatisfaction !== null ? filters().minSatisfaction : 'Any'}
                    </div>
                    <input
                      type="range"
                      min="1"
                      max="10"
                      value={filters().minSatisfaction ?? 1}
                      onInput={(e) => {
                        const val = parseInt(e.currentTarget.value);
                        handleRatingChange('minSatisfaction', val === 1 ? null : val);
                      }}
                      style={{ width: '100%' }}
                    />
                  </div>
                  <Show
                    when={filters().minProductivity !== null || filters().minSatisfaction !== null}
                  >
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        handleRatingChange('minProductivity', null);
                        handleRatingChange('minSatisfaction', null);
                      }}
                      style={{ color: tempoDesign.colors.destructive }}
                    >
                      Clear rating filters
                    </Button>
                  </Show>
                </div>
              </FilterDropdown>
            </div>

            {/* Sort controls */}
            <div
              style={{
                'margin-left': 'auto',
                display: 'flex',
                'align-items': 'center',
                gap: '8px',
              }}
            >
              <span
                style={{
                  'font-size': tempoDesign.typography.sizes.sm,
                  color: tempoDesign.colors.mutedForeground,
                }}
              >
                Sort by:
              </span>
              <For each={['date', 'productivity', 'satisfaction'] as SortField[]}>
                {(field) => (
                  <button
                    type="button"
                    onClick={() => handleSortChange(field)}
                    style={{
                      display: 'flex',
                      'align-items': 'center',
                      gap: '4px',
                      padding: '6px 10px',
                      background:
                        sortField() === field ? tempoDesign.colors.secondary : 'transparent',
                      border: `1px solid ${sortField() === field ? 'transparent' : tempoDesign.colors.border}`,
                      'border-radius': tempoDesign.radius.sm,
                      cursor: 'pointer',
                      'font-size': tempoDesign.typography.sizes.sm,
                      color:
                        sortField() === field
                          ? tempoDesign.colors.secondaryForeground
                          : tempoDesign.colors.foreground,
                      'text-transform': 'capitalize',
                    }}
                  >
                    {field}
                    <Show when={sortField() === field}>
                      <Show
                        when={sortDirection() === 'desc'}
                        fallback={<SortAscending size={12} />}
                      >
                        <SortDescending size={12} />
                      </Show>
                    </Show>
                  </button>
                )}
              </For>
            </div>

            {/* Clear all filters */}
            <Show when={activeFilterCount() > 0}>
              <button
                type="button"
                onClick={handleClearAllFilters}
                style={{
                  display: 'flex',
                  'align-items': 'center',
                  gap: '4px',
                  padding: '8px 12px',
                  background: tempoDesign.colors.destructive + '15',
                  border: 'none',
                  'border-radius': tempoDesign.radius.md,
                  cursor: 'pointer',
                  'font-size': tempoDesign.typography.sizes.sm,
                  color: tempoDesign.colors.destructive,
                }}
              >
                <X size={14} />
                Clear all
              </button>
            </Show>
          </div>

          {/* Active tag chips */}
          <Show when={filters().tags.length > 0}>
            <div
              style={{ display: 'flex', 'align-items': 'center', gap: '8px', 'flex-wrap': 'wrap' }}
            >
              <span
                style={{
                  'font-size': tempoDesign.typography.sizes.sm,
                  color: tempoDesign.colors.mutedForeground,
                }}
              >
                Filtering by:
              </span>
              <For each={filters().tags}>
                {(tag) => (
                  <span
                    style={{
                      display: 'flex',
                      'align-items': 'center',
                      gap: '6px',
                      padding: '4px 10px',
                      background: tempoDesign.colors.primary + '15',
                      'border-radius': tempoDesign.radius.full,
                      'font-size': tempoDesign.typography.sizes.sm,
                      color: tempoDesign.colors.primary,
                    }}
                  >
                    #{tag}
                    <button
                      type="button"
                      onClick={() => handleTagToggle(tag)}
                      style={{
                        background: 'none',
                        border: 'none',
                        cursor: 'pointer',
                        padding: 0,
                        color: tempoDesign.colors.primary,
                        display: 'flex',
                      }}
                    >
                      <X size={12} />
                    </button>
                  </span>
                )}
              </For>
            </div>
          </Show>

          {/* List */}
          <Show
            when={!isLoading()}
            fallback={
              <div
                style={{
                  padding: '48px',
                  'text-align': 'center',
                  color: tempoDesign.colors.mutedForeground,
                }}
              >
                Loading debriefs...
              </div>
            }
          >
            <Show
              when={filteredDebriefs().length > 0}
              fallback={
                <div
                  style={{
                    padding: '48px',
                    'text-align': 'center',
                    background: tempoDesign.colors.card,
                    border: `1px solid ${tempoDesign.colors.border}`,
                    'border-radius': tempoDesign.radius.lg,
                  }}
                >
                  <FileText
                    size={48}
                    color={tempoDesign.colors.mutedForeground}
                    style={{ 'margin-bottom': '16px' }}
                  />
                  <h3
                    style={{
                      'font-size': tempoDesign.typography.sizes.md,
                      'font-weight': tempoDesign.typography.weights.medium,
                      color: tempoDesign.colors.foreground,
                      margin: '0 0 8px 0',
                    }}
                  >
                    {debriefs().length === 0 ? 'No debriefs yet' : 'No matching debriefs'}
                  </h3>
                  <p
                    style={{
                      'font-size': tempoDesign.typography.sizes.sm,
                      color: tempoDesign.colors.mutedForeground,
                      margin: 0,
                    }}
                  >
                    {debriefs().length === 0
                      ? 'Complete a focus session and write a debrief to start tracking'
                      : 'Try adjusting your filters to see more results'}
                  </p>
                  <Show when={activeFilterCount() > 0}>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={handleClearAllFilters}
                      style={{ 'margin-top': '16px' }}
                    >
                      Clear all filters
                    </Button>
                  </Show>
                </div>
              }
            >
              <div style={{ display: 'flex', 'flex-direction': 'column', gap: '12px' }}>
                <For each={filteredDebriefs()}>
                  {(debrief) => (
                    <DebriefListItem
                      debrief={debrief}
                      onClick={() => handleDebriefClick(debrief)}
                    />
                  )}
                </For>
              </div>
            </Show>
          </Show>
        </div>
      </Show>
    </>
  );
};

export default DebriefsListView;
