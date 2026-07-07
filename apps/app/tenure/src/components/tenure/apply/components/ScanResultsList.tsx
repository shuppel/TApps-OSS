/**
 * ScanResultsList - S-Tier Discovered Jobs Display
 *
 * Displays jobs discovered from portal scans with:
 * - Filtering (by source, company, location)
 * - Sorting (by date, company, title)
 * - Quick evaluation
 * - Add to pipeline
 * - Dismiss/bookmark
 *
 * Design: Glassomorphic cards, phosphor-solid icons, liquid-tenure tokens
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import {
  Component,
  createSignal,
  Show,
  For,
  createMemo,
  JSX,
  type Component as ComponentType,
} from 'solid-js';
import {
  MagnifyingGlass,
  FunnelSimple,
  SortAscending,
  SortDescending,
  MapPin,
  Calendar,
  Star,
  Trash,
  Plus,
  Lightning,
  CheckCircle,
  Eye,
} from 'phosphor-solid';
import { applyStore } from '../store';
import { EvaluationBadge } from './EvaluationCard';
import { FluidCard } from '../../ui/FluidCard';
import { Row, Column } from '@shared/ui'
import { applyDesign } from '../theme/apply-design';
import type { DiscoveredJob } from '../../../../schemas/tenure';

interface ScanResultsListProps {
  onEvaluate?: (job: DiscoveredJob) => void;
  onAddToPipeline?: (job: DiscoveredJob) => void;
  onApply?: (job: DiscoveredJob) => void;
  currentTheme: () => {
    colors: {
      primary: string;
      secondary: string;
      text: string;
      textMuted: string;
      textOnPrimary: string;
      background: string;
      surface: string;
      border: string;
      success: string;
      warning: string;
      error: string;
    };
    fonts: {
      body: string;
      heading: string;
    };
    gradients: {
      primary: string;
    };
  };
}

type FilterMode = 'all' | 'unevaluated' | 'bookmarked';
type SortBy = 'date' | 'company' | 'title';

// ============================================================================
// FILTER BUTTON COMPONENT
// ============================================================================

const FilterButton: Component<{
  active: boolean;
  onClick: () => void;
  children: JSX.Element;
}> = (props) => (
  <button
    onClick={props.onClick}
    style={{
      ...applyDesign.styles.button.base,
      padding: `${applyDesign.spacing['2']} ${applyDesign.spacing['4']}`,
      'font-size': applyDesign.typography.sizes.sm,
      background: props.active ? `${applyDesign.colors.primary}20` : 'transparent',
      border: `1px solid ${props.active ? applyDesign.colors.primary : applyDesign.colors.border}`,
      color: props.active ? applyDesign.colors.primary : applyDesign.colors.text,
      'border-radius': applyDesign.radii.md,
    }}
  >
    {props.children}
  </button>
);

// ============================================================================
// ACTION BUTTON COMPONENT
// ============================================================================

const ActionButton: Component<{
  variant: 'primary' | 'secondary' | 'ghost';
  onClick: () => void;
  icon?: ComponentType<{ size?: number; color?: string; weight?: string }>;
  title?: string;
  children?: JSX.Element;
}> = (props) => {
  const variantStyles = {
    primary: {
      background: applyDesign.gradients.apply,
      color: '#FFFFFF',
      border: 'none',
    },
    secondary: {
      background: 'transparent',
      color: applyDesign.colors.textMuted,
      border: `1px solid ${applyDesign.colors.border}`,
    },
    ghost: {
      background: 'transparent',
      color: applyDesign.colors.textMuted,
      border: 'none',
    },
  };

  return (
    <button
      onClick={(e) => {
        e.stopPropagation();
        props.onClick();
      }}
      title={props.title}
      style={{
        ...applyDesign.styles.button.base,
        ...variantStyles[props.variant],
        padding: `${applyDesign.spacing['2']} ${applyDesign.spacing['3']}`,
        'font-size': applyDesign.typography.sizes.xs,
        'min-height': '32px',
      }}
    >
      {props.icon}
      {props.children}
    </button>
  );
};

// ============================================================================
// MAIN COMPONENT
// ============================================================================

export const ScanResultsList: Component<ScanResultsListProps> = (props) => {
  // Filter/sort state
  const [filterMode, setFilterMode] = createSignal<FilterMode>('all');
  const [sortBy, setSortBy] = createSignal<SortBy>('date');
  const [searchQuery, setSearchQuery] = createSignal('');
  const [sortAsc, setSortAsc] = createSignal(false);

  // Get filtered and sorted jobs
  const filteredJobs = createMemo(() => {
    let jobs = applyStore.state.discoveredJobs;

    // Apply filter
    switch (filterMode()) {
      case 'unevaluated':
        jobs = jobs.filter((j) => !j.evaluated && !j.isDismissed);
        break;
      case 'bookmarked':
        jobs = jobs.filter((j) => j.isBookmarked);
        break;
      case 'all':
        jobs = jobs.filter((j) => !j.isDismissed);
        break;
    }

    // Apply search
    const query = searchQuery().toLowerCase();
    if (query) {
      jobs = jobs.filter(
        (j) =>
          j.title.toLowerCase().includes(query) ||
          j.company.toLowerCase().includes(query) ||
          j.location?.toLowerCase().includes(query)
      );
    }

    // Apply sort
    const sortKey = sortBy();
    const asc = sortAsc();
    jobs = [...jobs].sort((a, b) => {
      let result = 0;
      switch (sortKey) {
        case 'date':
          result = new Date(b.discoveredAt).getTime() - new Date(a.discoveredAt).getTime();
          break;
        case 'company':
          result = a.company.localeCompare(b.company);
          break;
        case 'title':
          result = a.title.localeCompare(b.title);
          break;
      }
      return asc ? -result : result;
    });

    return jobs;
  });

  // Handle bookmark toggle
  const handleBookmark = (job: DiscoveredJob) => {
    applyStore.bookmarkJob(job.id, !job.isBookmarked);
  };

  // Handle dismiss
  const handleDismiss = (job: DiscoveredJob) => {
    applyStore.dismissJob(job.id);
  };

  // Get evaluation for job
  const getEvaluation = (job: DiscoveredJob) => {
    if (!job.evaluationId) return null;
    return applyStore.state.evaluations.get(job.id);
  };

  return (
    <Column gap="lg">
      {/* Header Controls */}
      <Column gap="md">
        {/* Search Input */}
        <div style={{ position: 'relative' }}>
          <MagnifyingGlass
            size={18}
            weight="duotone"
            color={applyDesign.colors.textMuted}
            style={{
              position: 'absolute',
              left: '14px',
              top: '50%',
              transform: 'translateY(-50%)',
              'pointer-events': 'none',
            }}
          />
          <input
            type="text"
            value={searchQuery()}
            onInput={(e) => setSearchQuery(e.currentTarget.value)}
            placeholder="Search jobs by title, company, or location..."
            style={{
              ...applyDesign.styles.input.base,
              'padding-left': '44px',
            }}
          />
        </div>

        {/* Filter & Sort Row */}
        <Row gap="md" style={{ 'flex-wrap': 'wrap' }} align="center">
          {/* Filter Buttons */}
          <Row gap="sm" align="center">
            <FunnelSimple size={16} weight="duotone" color={applyDesign.colors.textMuted} />
            <FilterButton active={filterMode() === 'all'} onClick={() => setFilterMode('all')}>
              All
            </FilterButton>
            <FilterButton
              active={filterMode() === 'unevaluated'}
              onClick={() => setFilterMode('unevaluated')}
            >
              Unevaluated
            </FilterButton>
            <FilterButton
              active={filterMode() === 'bookmarked'}
              onClick={() => setFilterMode('bookmarked')}
            >
              Bookmarked
            </FilterButton>
          </Row>

          {/* Spacer */}
          <div style={{ flex: 1 }} />

          {/* Sort Controls */}
          <Row gap="sm" align="center">
            <select
              value={sortBy()}
              onChange={(e) => setSortBy(e.currentTarget.value as SortBy)}
              style={{
                ...applyDesign.styles.input.base,
                width: 'auto',
                'min-height': '36px',
                padding: `${applyDesign.spacing['2']} ${applyDesign.spacing['3']}`,
                'padding-right': applyDesign.spacing['8'],
                appearance: 'none',
                cursor: 'pointer',
              }}
            >
              <option value="date">Sort by Date</option>
              <option value="company">Sort by Company</option>
              <option value="title">Sort by Title</option>
            </select>
            <button
              onClick={() => setSortAsc(!sortAsc())}
              style={{
                ...applyDesign.styles.button.base,
                ...applyDesign.styles.button.secondary,
                padding: applyDesign.spacing['2'],
                'min-width': '36px',
                'min-height': '36px',
              }}
              title={sortAsc() ? 'Sort Ascending' : 'Sort Descending'}
            >
              <Show when={sortAsc()} fallback={<SortDescending size={18} weight="duotone" />}>
                <SortAscending size={18} weight="duotone" />
              </Show>
            </button>
          </Row>
        </Row>

        {/* Results Count */}
        <span
          style={{
            'font-size': applyDesign.typography.sizes.sm,
            color: applyDesign.colors.textMuted,
          }}
        >
          {filteredJobs().length} job{filteredJobs().length !== 1 ? 's' : ''} found
        </span>
      </Column>

      {/* Jobs List */}
      <Show
        when={filteredJobs().length > 0}
        fallback={
          <FluidCard variant="default">
            <Column
              gap="md"
              align="center"
              style={{
                padding: applyDesign.spacing['12'],
                'text-align': 'center',
              }}
            >
              <MagnifyingGlass size={48} weight="duotone" color={applyDesign.colors.textMuted} />
              <Column gap="xs" align="center">
                <span
                  style={{
                    'font-size': applyDesign.typography.sizes.lg,
                    'font-weight': applyDesign.typography.weights.semibold,
                    color: applyDesign.colors.text,
                  }}
                >
                  No Jobs Found
                </span>
                <span
                  style={{
                    'font-size': applyDesign.typography.sizes.sm,
                    color: applyDesign.colors.textMuted,
                  }}
                >
                  {searchQuery()
                    ? 'Try adjusting your search or filters'
                    : 'Start a scan to discover jobs'}
                </span>
              </Column>
            </Column>
          </FluidCard>
        }
      >
        <Column gap="md">
          <For each={filteredJobs()}>
            {(job) => {
              const evaluation = getEvaluation(job);

              return (
                <FluidCard variant="default" hoverable class="apply-card">
                  <Row gap="md" justify="space-between" style={{ 'flex-wrap': 'wrap' }}>
                    {/* Job Info */}
                    <Column gap="sm" style={{ flex: 1, 'min-width': '200px' }}>
                      <Row gap="md" align="start">
                        <Column gap="xs" style={{ flex: 1 }}>
                          <span
                            style={{
                              'font-size': applyDesign.typography.sizes.lg,
                              'font-weight': applyDesign.typography.weights.semibold,
                              color: applyDesign.colors.text,
                            }}
                          >
                            {job.title}
                          </span>
                          <span
                            style={{
                              'font-size': applyDesign.typography.sizes.sm,
                              color: applyDesign.colors.textMuted,
                            }}
                          >
                            {job.company}
                          </span>
                        </Column>

                        {/* Evaluation Badge */}
                        <Show when={evaluation}>
                          <EvaluationBadge
                            fitScore={evaluation!.fitScore}
                            recommendation={evaluation!.recommendation}
                            currentTheme={props.currentTheme}
                          />
                        </Show>
                      </Row>

                      {/* Metadata Tags */}
                      <Row gap="sm" style={{ 'flex-wrap': 'wrap' }}>
                        <Show when={job.location}>
                          <Row
                            gap="xs"
                            align="center"
                            style={{
                              padding: `${applyDesign.spacing['1']} ${applyDesign.spacing['2']}`,
                              background: applyDesign.glass.background.medium,
                              'border-radius': applyDesign.radii.sm,
                            }}
                          >
                            <MapPin
                              size={12}
                              weight="duotone"
                              color={applyDesign.colors.textMuted}
                            />
                            <span
                              style={{
                                'font-size': applyDesign.typography.sizes.xs,
                                color: applyDesign.colors.textMuted,
                              }}
                            >
                              {job.location}
                            </span>
                          </Row>
                        </Show>
                        <Show when={job.locationType}>
                          <span
                            style={{
                              padding: `${applyDesign.spacing['1']} ${applyDesign.spacing['2']}`,
                              background: applyDesign.glass.background.medium,
                              'border-radius': applyDesign.radii.sm,
                              'font-size': applyDesign.typography.sizes.xs,
                              color: applyDesign.colors.textMuted,
                            }}
                          >
                            {job.locationType}
                          </span>
                        </Show>
                        <span
                          style={{
                            padding: `${applyDesign.spacing['1']} ${applyDesign.spacing['2']}`,
                            background: `${applyDesign.colors.secondary}20`,
                            'border-radius': applyDesign.radii.sm,
                            'font-size': applyDesign.typography.sizes.xs,
                            color: applyDesign.colors.secondary,
                          }}
                        >
                          {job.source.replace('_', ' ')}
                        </span>
                        <Row
                          gap="xs"
                          align="center"
                          style={{
                            padding: `${applyDesign.spacing['1']} ${applyDesign.spacing['2']}`,
                            background: applyDesign.glass.background.medium,
                            'border-radius': applyDesign.radii.sm,
                          }}
                        >
                          <Calendar
                            size={12}
                            weight="duotone"
                            color={applyDesign.colors.textMuted}
                          />
                          <span
                            style={{
                              'font-size': applyDesign.typography.sizes.xs,
                              color: applyDesign.colors.textMuted,
                            }}
                          >
                            {new Date(job.discoveredAt).toLocaleDateString()}
                          </span>
                        </Row>
                      </Row>

                      {/* Actions */}
                      <Row gap="sm" style={{ 'margin-top': applyDesign.spacing['2'] }}>
                        <Show when={!job.evaluated}>
                          <ActionButton
                            variant="primary"
                            onClick={() => props.onEvaluate?.(job)}
                            icon={<Eye size={14} weight="bold" style={{ 'margin-right': '4px' }} />}
                          >
                            Evaluate
                          </ActionButton>
                        </Show>
                        <Show when={!job.addedToPipeline}>
                          <ActionButton
                            variant={job.evaluated ? 'primary' : 'secondary'}
                            onClick={() => props.onApply?.(job)}
                            icon={
                              <Lightning
                                size={14}
                                weight="bold"
                                style={{ 'margin-right': '4px' }}
                              />
                            }
                            title={
                              job.evaluated
                                ? 'Apply to this job'
                                : 'Evaluate first for best results'
                            }
                          >
                            Apply
                          </ActionButton>
                          <ActionButton
                            variant="secondary"
                            onClick={() => props.onAddToPipeline?.(job)}
                            icon={
                              <Plus size={14} weight="bold" style={{ 'margin-right': '4px' }} />
                            }
                          >
                            Pipeline
                          </ActionButton>
                        </Show>
                        <Show when={job.addedToPipeline}>
                          <Row
                            gap="xs"
                            align="center"
                            style={{
                              'font-size': applyDesign.typography.sizes.xs,
                              color: applyDesign.colors.completed,
                            }}
                          >
                            <CheckCircle size={14} weight="fill" />
                            Applied
                          </Row>
                        </Show>
                        <ActionButton
                          variant="ghost"
                          onClick={() => handleBookmark(job)}
                          title={job.isBookmarked ? 'Remove bookmark' : 'Bookmark'}
                        >
                          <Show
                            when={job.isBookmarked}
                            fallback={<Star size={16} weight="duotone" />}
                          >
                            <Star size={16} weight="fill" color={applyDesign.colors.track} />
                          </Show>
                        </ActionButton>
                        <ActionButton
                          variant="ghost"
                          onClick={() => handleDismiss(job)}
                          title="Dismiss"
                        >
                          <Trash size={16} weight="duotone" />
                        </ActionButton>
                      </Row>
                    </Column>
                  </Row>
                </FluidCard>
              );
            }}
          </For>
        </Column>
      </Show>
    </Column>
  );
};
