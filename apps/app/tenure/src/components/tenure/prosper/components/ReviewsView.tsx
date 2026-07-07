/**
 * ReviewsView - 360 Reviews & Feedback Collection
 *
 * Features:
 * - Review cycles list with status badges
 * - Create new review cycle form
 * - Self-review section with ratings and text responses
 * - External feedback collection with shareable links
 * - Accolades showcase
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Component, createSignal, createMemo, createEffect, For, Show } from 'solid-js';
import { prosperStore } from '../store';
import type {
  ReviewCycleStatus,
  FeedbackSource,
  AccoladeEntry,
  FeedbackRequest,
} from '../../../../schemas/tenure';
import { createDefaultReviewQuestions } from '../../../../schemas/tenure';
import { canUseFeedbackRequest } from '@shared/auth'
import { Paywall } from '@shared/auth'
import { logger } from '@shared/auth'

const feedbackLog = logger.create('FeedbackCollection');
import { ArrowLeft } from 'phosphor-solid';
import { SnapshotSection } from './SnapshotSection';
import { MobileLayout } from '../../lib/MobileLayout';
import { Grid, Col } from '@shared/ui'
import { PageHeader } from '../../lib/PageHeader';
import { MobileDrawerNavItem } from '../../lib/mobile-menu-context';

// ============================================================================
// TYPES
// ============================================================================

interface ReviewsViewProps {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  currentTheme: () => any;
  onNavigate: (section: 'dashboard' | 'your-worth' | 'journal' | 'reviews' | 'export') => void;
  onOpenProfile?: () => void;
  onOpenSettings?: () => void;
}

// ==========================================================================
// ICON COMPONENTS FOR NAV
// ==========================================================================

const IconHome: Component<{ size?: number; color?: string }> = (props) => (
  <svg
    width={props.size || 24}
    height={props.size || 24}
    viewBox="0 0 24 24"
    fill="none"
    stroke={props.color || 'currentColor'}
    stroke-width="2"
    stroke-linecap="round"
    stroke-linejoin="round"
  >
    <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
    <polyline points="9 22 9 12 15 12 15 22" />
  </svg>
);

const IconDollar: Component<{ size?: number; color?: string }> = (props) => (
  <svg
    width={props.size || 24}
    height={props.size || 24}
    viewBox="0 0 24 24"
    fill="none"
    stroke={props.color || 'currentColor'}
    stroke-width="2"
    stroke-linecap="round"
    stroke-linejoin="round"
  >
    <line x1="12" y1="1" x2="12" y2="23" />
    <path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" />
  </svg>
);

const IconJournal: Component<{ size?: number; color?: string }> = (props) => (
  <svg
    width={props.size || 24}
    height={props.size || 24}
    viewBox="0 0 24 24"
    fill="none"
    stroke={props.color || 'currentColor'}
    stroke-width="2"
    stroke-linecap="round"
    stroke-linejoin="round"
  >
    <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
    <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
    <line x1="8" y1="7" x2="16" y2="7" />
    <line x1="8" y1="11" x2="14" y2="11" />
  </svg>
);

const IconReviewNav: Component<{ size?: number; color?: string }> = (props) => (
  <svg
    width={props.size || 24}
    height={props.size || 24}
    viewBox="0 0 24 24"
    fill="none"
    stroke={props.color || 'currentColor'}
    stroke-width="2"
    stroke-linecap="round"
    stroke-linejoin="round"
  >
    <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
    <circle cx="9" cy="7" r="4" />
    <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
    <path d="M16 3.13a4 4 0 0 1 0 7.75" />
  </svg>
);

const IconExport: Component<{ size?: number; color?: string }> = (props) => (
  <svg
    width={props.size || 24}
    height={props.size || 24}
    viewBox="0 0 24 24"
    fill="none"
    stroke={props.color || 'currentColor'}
    stroke-width="2"
    stroke-linecap="round"
    stroke-linejoin="round"
  >
    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
    <polyline points="17 8 12 3 7 8" />
    <line x1="12" y1="3" x2="12" y2="15" />
  </svg>
);

// ==========================================================================
// NAVIGATION CONSTANTS
// ==========================================================================

const PROSPER_NAV_ITEMS: MobileDrawerNavItem[] = [
  { id: 'dashboard', label: 'Dashboard', icon: IconHome, ariaLabel: 'Dashboard' },
  {
    id: 'your-worth',
    label: 'Your Worth',
    icon: IconDollar,
    ariaLabel: 'Your Worth - Compensation tracking',
  },
  { id: 'journal', label: 'Journal', icon: IconJournal, ariaLabel: 'Journal - Career log' },
  { id: 'reviews', label: '360 Reviews', icon: IconReviewNav, ariaLabel: '360 Reviews' },
  { id: 'export', label: 'Export', icon: IconExport, ariaLabel: 'Export data' },
];

type ActiveTab = 'cycles' | 'self-review' | 'feedback' | 'accolades';

// ============================================================================
// ICONS
// ============================================================================

const PlusIcon: Component = () => (
  <svg
    width="20"
    height="20"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="2"
  >
    <line x1="12" y1="5" x2="12" y2="19" />
    <line x1="5" y1="12" x2="19" y2="12" />
  </svg>
);

const CopyIcon: Component = () => (
  <svg
    width="16"
    height="16"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="2"
  >
    <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
    <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
  </svg>
);

const StarIcon: Component = () => (
  <svg
    width="18"
    height="18"
    viewBox="0 0 24 24"
    fill="currentColor"
    stroke="currentColor"
    stroke-width="1"
  >
    <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
  </svg>
);

const StarOutlineIcon: Component = () => (
  <svg
    width="18"
    height="18"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="2"
  >
    <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
  </svg>
);

// ============================================================================
// HELPERS
// ============================================================================

const getStatusColor = (status: ReviewCycleStatus): string => {
  switch (status) {
    case 'draft':
      return '#6B7280'; // gray
    case 'in-progress':
      return '#3B82F6'; // blue
    case 'collecting-feedback':
      return '#F59E0B'; // amber
    case 'completed':
      return '#10B981'; // green
    default:
      return '#6B7280';
  }
};

const getStatusLabel = (status: ReviewCycleStatus): string => {
  switch (status) {
    case 'draft':
      return 'Draft';
    case 'in-progress':
      return 'In Progress';
    case 'collecting-feedback':
      return 'Collecting Feedback';
    case 'completed':
      return 'Completed';
    default:
      return status;
  }
};

const formatDate = (date: Date | undefined): string => {
  if (!date) return 'N/A';
  return new Date(date).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
};

const getCategoryColor = (category: AccoladeEntry['category']): string => {
  switch (category) {
    case 'technical':
      return '#3B82F6';
    case 'leadership':
      return '#8B5CF6';
    case 'collaboration':
      return '#10B981';
    case 'innovation':
      return '#F59E0B';
    case 'impact':
      return '#EF4444';
    case 'other':
    default:
      return '#6B7280';
  }
};

// ============================================================================
// STATUS BADGE COMPONENT
// ============================================================================

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const StatusBadge: Component<{ status: ReviewCycleStatus; theme: () => any }> = (props) => {
  const color = () => getStatusColor(props.status);
  return (
    <span
      style={{
        display: 'inline-flex',
        'align-items': 'center',
        padding: '4px 12px',
        'border-radius': '12px',
        background: `${color()}20`,
        color: color(),
        'font-size': '12px',
        'font-weight': '600',
        'text-transform': 'capitalize',
      }}
    >
      {getStatusLabel(props.status)}
    </span>
  );
};

// ============================================================================
// RATING STARS COMPONENT
// ============================================================================

const RatingStars: Component<{
  value: number;
  onChange?: (value: number) => void;
  readonly?: boolean;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  theme: () => any;
}> = (props) => {
  return (
    <div style={{ display: 'flex', gap: '4px' }}>
      <For each={[1, 2, 3, 4, 5]}>
        {(star) => (
          <button
            type="button"
            onClick={() => !props.readonly && props.onChange?.(star)}
            disabled={props.readonly}
            style={{
              background: 'none',
              border: 'none',
              padding: '2px',
              cursor: props.readonly ? 'default' : 'pointer',
              color: star <= props.value ? '#F59E0B' : props.theme().colors.border,
              transition: 'color 0.2s',
            }}
          >
            <Show when={star <= props.value} fallback={<StarOutlineIcon />}>
              <StarIcon />
            </Show>
          </button>
        )}
      </For>
    </div>
  );
};

// ============================================================================
// CREATE REVIEW CYCLE FORM
// ============================================================================

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const CreateReviewCycleForm: Component<{ onClose: () => void; theme: () => any }> = (props) => {
  const theme = () => props.theme();
  const [name, setName] = createSignal('');
  const [periodStart, setPeriodStart] = createSignal('');
  const [periodEnd, setPeriodEnd] = createSignal('');

  const inputStyle = () => ({
    width: '100%',
    padding: '10px 12px',
    background: theme().colors.background,
    border: `1px solid ${theme().colors.border}`,
    'border-radius': '8px',
    color: theme().colors.text,
    'font-family': "'Space Grotesk', system-ui, sans-serif",
    'font-size': '14px',
  });

  const handleSubmit = (e: globalThis.Event) => {
    e.preventDefault();

    const cycle = {
      name: name() || `Review ${new Date().toLocaleDateString()}`,
      periodStart: new Date(periodStart()),
      periodEnd: new Date(periodEnd()),
      company: prosperStore.state.employmentState.currentCompany || 'Current Company',
      title: prosperStore.state.employmentState.currentTitle || 'Current Role',
      employerId: prosperStore.state.employmentState.currentEmployerId,
      questions: createDefaultReviewQuestions(),
      status: 'draft' as ReviewCycleStatus,
      feedbackRequestsSent: 0,
      feedbackReceived: 0,
    };

    prosperStore.addReviewCycle(cycle);
    props.onClose();
  };

  return (
    <form
      onSubmit={handleSubmit}
      style={{ display: 'flex', 'flex-direction': 'column', gap: '16px' }}
    >
      <div>
        <label
          style={{
            display: 'block',
            'font-size': '14px',
            'font-weight': '500',
            color: theme().colors.text,
            'margin-bottom': '6px',
          }}
        >
          Review Cycle Name
        </label>
        <input
          type="text"
          value={name()}
          onInput={(e) => setName(e.currentTarget.value)}
          placeholder="e.g., Q4 2025 Review"
          style={inputStyle()}
        />
      </div>

      <Grid columns={1} columnsMd={2} gap="md">
        <Col>
          <label
            style={{
              display: 'block',
              'font-size': '14px',
              'font-weight': '500',
              color: theme().colors.text,
              'margin-bottom': '6px',
            }}
          >
            Period Start <span style={{ color: theme().colors.accent }}>*</span>
          </label>
          <input
            type="date"
            value={periodStart()}
            onInput={(e) => setPeriodStart(e.currentTarget.value)}
            required
            style={inputStyle()}
          />
        </Col>

        <Col>
          <label
            style={{
              display: 'block',
              'font-size': '14px',
              'font-weight': '500',
              color: theme().colors.text,
              'margin-bottom': '6px',
            }}
          >
            Period End <span style={{ color: theme().colors.accent }}>*</span>
          </label>
          <input
            type="date"
            value={periodEnd()}
            onInput={(e) => setPeriodEnd(e.currentTarget.value)}
            required
            style={inputStyle()}
          />
        </Col>
      </Grid>

      <div
        style={{
          background: theme().colors.background,
          padding: '12px 16px',
          'border-radius': '8px',
          border: `1px solid ${theme().colors.border}`,
        }}
      >
        <p style={{ margin: 0, 'font-size': '13px', color: theme().colors.textMuted }}>
          <strong>Company:</strong> {prosperStore.state.employmentState.currentCompany || 'Not set'}
          <br />
          <strong>Title:</strong> {prosperStore.state.employmentState.currentTitle || 'Not set'}
        </p>
      </div>

      <div style={{ display: 'flex', gap: '12px', 'justify-content': 'flex-end' }}>
        <button
          type="button"
          onClick={() => props.onClose()}
          style={{
            background: 'transparent',
            color: theme().colors.textMuted,
            border: `1px solid ${theme().colors.border}`,
            padding: '10px 20px',
            'border-radius': '8px',
            cursor: 'pointer',
            'font-family': "'Space Grotesk', system-ui, sans-serif",
            'font-size': '14px',
          }}
        >
          Cancel
        </button>
        <button
          type="submit"
          style={{
            background: theme().colors.secondary,
            color: '#FFF',
            border: 'none',
            padding: '10px 20px',
            'border-radius': '8px',
            cursor: 'pointer',
            'font-family': "'Space Grotesk', system-ui, sans-serif",
            'font-weight': '600',
            'font-size': '14px',
          }}
        >
          Create Review Cycle
        </button>
      </div>
    </form>
  );
};

// ============================================================================
// REVIEW CYCLES LIST
// ============================================================================

const EllipsisIcon: Component = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
    <circle cx="12" cy="5" r="2" />
    <circle cx="12" cy="12" r="2" />
    <circle cx="12" cy="19" r="2" />
  </svg>
);

const ReviewCyclesList: Component<{
  onSelectCycle: (id: string) => void;
  onCreateNew: () => void;
  onDuplicateCycle: (id: string) => void;
  onDeleteCycle: (id: string) => void;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  theme: () => any;
}> = (props) => {
  const theme = () => props.theme();
  const cycles = createMemo(() =>
    [...prosperStore.state.reviewCycles].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    )
  );

  const [openMenuId, setOpenMenuId] = createSignal<string | null>(null);
  const [deleteModalCycleId, setDeleteModalCycleId] = createSignal<string | null>(null);
  const [deleteConfirmText, setDeleteConfirmText] = createSignal('');
  const [deleteConfirmCheck, setDeleteConfirmCheck] = createSignal(false);

  const cycleToDelete = createMemo(() => cycles().find((c) => c.id === deleteModalCycleId()));

  const canDelete = createMemo(() => {
    const cycle = cycleToDelete();
    if (!cycle) return false;
    return deleteConfirmText().toLowerCase() === cycle.name.toLowerCase() && deleteConfirmCheck();
  });

  // Close menu when clicking outside
  createEffect(() => {
    if (openMenuId()) {
      const handleClickOutside = () => setOpenMenuId(null);
      document.addEventListener('click', handleClickOutside);
      return () => document.removeEventListener('click', handleClickOutside);
    }
  });

  return (
    <div data-onboarding-id="tenure-reviews-cycles">
      <div
        style={{
          display: 'flex',
          'justify-content': 'space-between',
          'align-items': 'center',
          'margin-bottom': '24px',
        }}
      >
        <h3
          style={{
            'font-family': "'Playfair Display', Georgia, serif",
            'font-size': '20px',
            color: theme().colors.text,
            margin: 0,
          }}
        >
          Review Cycles
        </h3>
        <button
          onClick={() => props.onCreateNew()}
          style={{
            background: theme().colors.secondary,
            color: '#FFF',
            border: 'none',
            padding: '10px 16px',
            'border-radius': '8px',
            cursor: 'pointer',
            'font-family': "'Space Grotesk', system-ui, sans-serif",
            'font-weight': '600',
            'font-size': '14px',
            display: 'flex',
            'align-items': 'center',
            gap: '8px',
          }}
        >
          <PlusIcon />
          New Review Cycle
        </button>
      </div>

      <Show
        when={cycles().length > 0}
        fallback={
          <div
            style={{
              background: theme().colors.surface,
              padding: '48px 32px',
              'border-radius': '16px',
              'text-align': 'center',
              border: `2px dashed ${theme().colors.border}`,
            }}
          >
            <div style={{ 'font-size': '48px', 'margin-bottom': '16px' }}>360</div>
            <h3
              style={{
                'font-family': "'Playfair Display', Georgia, serif",
                'font-size': '20px',
                color: theme().colors.text,
                'margin-bottom': '8px',
              }}
            >
              No Review Cycles Yet
            </h3>
            <p style={{ color: theme().colors.textMuted, 'margin-bottom': '24px' }}>
              Start your first 360 review cycle to gather self-assessment and external feedback
            </p>
            <button
              onClick={props.onCreateNew}
              style={{
                background: theme().colors.secondary,
                color: '#FFF',
                border: 'none',
                padding: '12px 24px',
                'border-radius': '8px',
                cursor: 'pointer',
                'font-family': "'Space Grotesk', system-ui, sans-serif",
                'font-weight': '600',
                'font-size': '14px',
              }}
            >
              Create Your First Review Cycle
            </button>
          </div>
        }
      >
        <div style={{ display: 'flex', 'flex-direction': 'column', gap: '12px' }}>
          <For each={cycles()}>
            {(cycle) => (
              <div
                onClick={() => props.onSelectCycle(cycle.id)}
                style={{
                  background: theme().colors.surface,
                  padding: '20px',
                  'border-radius': '12px',
                  border: `1px solid ${theme().colors.border}`,
                  cursor: 'pointer',
                  transition: 'border-color 0.2s',
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.borderColor = theme().colors.secondary;
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.borderColor = theme().colors.border;
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    'justify-content': 'space-between',
                    'align-items': 'start',
                    'margin-bottom': '12px',
                  }}
                >
                  <div style={{ flex: 1 }}>
                    <h4
                      style={{
                        'font-family': "'Playfair Display', Georgia, serif",
                        'font-size': '18px',
                        color: theme().colors.text,
                        margin: '0 0 4px 0',
                      }}
                    >
                      {cycle.name}
                    </h4>
                    <p style={{ 'font-size': '14px', color: theme().colors.textMuted, margin: 0 }}>
                      {cycle.company} - {cycle.title}
                    </p>
                  </div>
                  <div style={{ display: 'flex', 'align-items': 'center', gap: '12px' }}>
                    <StatusBadge status={cycle.status} theme={theme} />

                    {/* Ellipsis Menu */}
                    <div style={{ position: 'relative' }}>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setOpenMenuId(openMenuId() === cycle.id ? null : cycle.id);
                        }}
                        style={{
                          background: 'transparent',
                          border: 'none',
                          padding: '4px',
                          cursor: 'pointer',
                          color: theme().colors.textMuted,
                          'border-radius': '4px',
                          display: 'flex',
                          'align-items': 'center',
                          'justify-content': 'center',
                        }}
                        onMouseEnter={(e) => {
                          e.currentTarget.style.background = theme().colors.background;
                        }}
                        onMouseLeave={(e) => {
                          e.currentTarget.style.background = 'transparent';
                        }}
                      >
                        <EllipsisIcon />
                      </button>

                      {/* Dropdown Menu */}
                      <Show when={openMenuId() === cycle.id}>
                        <div
                          style={{
                            position: 'absolute',
                            top: '100%',
                            right: 0,
                            'margin-top': '4px',
                            background: theme().colors.surface,
                            border: `1px solid ${theme().colors.border}`,
                            'border-radius': '8px',
                            'box-shadow': '0 4px 12px rgba(0,0,0,0.15)',
                            'min-width': '160px',
                            'z-index': 100,
                            overflow: 'hidden',
                          }}
                          onClick={(e) => e.stopPropagation()}
                        >
                          <button
                            onClick={() => {
                              setOpenMenuId(null);
                              props.onSelectCycle(cycle.id);
                            }}
                            style={{
                              width: '100%',
                              padding: '10px 14px',
                              background: 'transparent',
                              border: 'none',
                              'text-align': 'left',
                              cursor: 'pointer',
                              'font-family': "'Space Grotesk', system-ui, sans-serif",
                              'font-size': '14px',
                              color: theme().colors.text,
                              display: 'flex',
                              'align-items': 'center',
                              gap: '10px',
                            }}
                            onMouseEnter={(e) =>
                              (e.currentTarget.style.background = theme().colors.background)
                            }
                            onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
                          >
                            <svg
                              width="16"
                              height="16"
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="currentColor"
                              stroke-width="2"
                            >
                              <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                              <circle cx="12" cy="12" r="3" />
                            </svg>
                            View / Edit
                          </button>

                          <button
                            onClick={() => {
                              setOpenMenuId(null);
                              props.onDuplicateCycle(cycle.id);
                            }}
                            style={{
                              width: '100%',
                              padding: '10px 14px',
                              background: 'transparent',
                              border: 'none',
                              'text-align': 'left',
                              cursor: 'pointer',
                              'font-family': "'Space Grotesk', system-ui, sans-serif",
                              'font-size': '14px',
                              color: theme().colors.text,
                              display: 'flex',
                              'align-items': 'center',
                              gap: '10px',
                            }}
                            onMouseEnter={(e) =>
                              (e.currentTarget.style.background = theme().colors.background)
                            }
                            onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
                          >
                            <svg
                              width="16"
                              height="16"
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="currentColor"
                              stroke-width="2"
                            >
                              <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
                              <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
                            </svg>
                            Duplicate
                          </button>

                          <div
                            style={{
                              height: '1px',
                              background: theme().colors.border,
                              margin: '4px 0',
                            }}
                          />

                          <button
                            onClick={() => {
                              setOpenMenuId(null);
                              setDeleteModalCycleId(cycle.id);
                              setDeleteConfirmText('');
                              setDeleteConfirmCheck(false);
                            }}
                            style={{
                              width: '100%',
                              padding: '10px 14px',
                              background: 'transparent',
                              border: 'none',
                              'text-align': 'left',
                              cursor: 'pointer',
                              'font-family': "'Space Grotesk', system-ui, sans-serif",
                              'font-size': '14px',
                              color: '#DC2626',
                              display: 'flex',
                              'align-items': 'center',
                              gap: '10px',
                            }}
                            onMouseEnter={(e) => (e.currentTarget.style.background = '#FEF2F2')}
                            onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
                          >
                            <svg
                              width="16"
                              height="16"
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="currentColor"
                              stroke-width="2"
                            >
                              <polyline points="3 6 5 6 21 6" />
                              <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                              <line x1="10" y1="11" x2="10" y2="17" />
                              <line x1="14" y1="11" x2="14" y2="17" />
                            </svg>
                            Delete
                          </button>
                        </div>
                      </Show>
                    </div>
                  </div>
                </div>

                <div
                  style={{ display: 'flex', gap: '24px', 'font-size': '13px', 'flex-wrap': 'wrap' }}
                >
                  <div>
                    <span style={{ color: theme().colors.textMuted }}>Period: </span>
                    <span style={{ color: theme().colors.text }}>
                      {formatDate(cycle.periodStart)} - {formatDate(cycle.periodEnd)}
                    </span>
                  </div>
                  <div>
                    <span style={{ color: theme().colors.textMuted }}>Feedback: </span>
                    <span style={{ color: theme().colors.text }}>
                      {cycle.feedbackReceived} / {cycle.feedbackRequestsSent} received
                    </span>
                  </div>
                </div>
              </div>
            )}
          </For>
        </div>
      </Show>

      {/* Delete Confirmation Modal */}
      <Show when={deleteModalCycleId()}>
        <div
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            background: 'rgba(0,0,0,0.7)',
            'z-index': 200,
            display: 'flex',
            'align-items': 'center',
            'justify-content': 'center',
            padding: '24px',
          }}
          onClick={() => setDeleteModalCycleId(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              background: theme().colors.surface,
              'border-radius': '16px',
              'max-width': '480px',
              width: '100%',
              padding: '32px',
              'box-shadow': '0 20px 40px rgba(0,0,0,0.3)',
            }}
          >
            {/* Warning Icon */}
            <div
              style={{
                width: '56px',
                height: '56px',
                'border-radius': '50%',
                background: '#FEF2F2',
                display: 'flex',
                'align-items': 'center',
                'justify-content': 'center',
                margin: '0 auto 20px',
              }}
            >
              <svg
                width="28"
                height="28"
                viewBox="0 0 24 24"
                fill="none"
                stroke="#DC2626"
                stroke-width="2"
              >
                <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
                <line x1="12" y1="9" x2="12" y2="13" />
                <line x1="12" y1="17" x2="12.01" y2="17" />
              </svg>
            </div>

            <h3
              style={{
                'font-family': "'Playfair Display', Georgia, serif",
                'font-size': '22px',
                color: theme().colors.text,
                'text-align': 'center',
                margin: '0 0 8px 0',
              }}
            >
              Delete Review Cycle?
            </h3>

            <p
              style={{
                'font-size': '14px',
                color: theme().colors.textMuted,
                'text-align': 'center',
                margin: '0 0 24px 0',
                'line-height': '1.5',
              }}
            >
              This will permanently delete{' '}
              <strong style={{ color: theme().colors.text }}>"{cycleToDelete()?.name}"</strong>{' '}
              including all self-review data, feedback requests, and responses.
              <br />
              <br />
              <strong style={{ color: '#DC2626' }}>This action cannot be undone.</strong>
            </p>

            {/* Type to confirm */}
            <div style={{ 'margin-bottom': '16px' }}>
              <label
                style={{
                  display: 'block',
                  'font-size': '13px',
                  color: theme().colors.textMuted,
                  'margin-bottom': '6px',
                }}
              >
                Type{' '}
                <strong style={{ color: theme().colors.text }}>"{cycleToDelete()?.name}"</strong> to
                confirm:
              </label>
              <input
                type="text"
                value={deleteConfirmText()}
                onInput={(e) => setDeleteConfirmText(e.currentTarget.value)}
                placeholder="Type cycle name here"
                style={{
                  width: '100%',
                  padding: '10px 12px',
                  background: theme().colors.background,
                  border: `1px solid ${theme().colors.border}`,
                  'border-radius': '8px',
                  color: theme().colors.text,
                  'font-family': "'Space Grotesk', system-ui, sans-serif",
                  'font-size': '14px',
                  'box-sizing': 'border-box',
                }}
              />
            </div>

            {/* Checkbox confirmation */}
            <label
              style={{
                display: 'flex',
                'align-items': 'flex-start',
                gap: '10px',
                cursor: 'pointer',
                'margin-bottom': '24px',
                'font-size': '13px',
                color: theme().colors.text,
              }}
            >
              <input
                type="checkbox"
                checked={deleteConfirmCheck()}
                onChange={(e) => setDeleteConfirmCheck(e.currentTarget.checked)}
                style={{
                  'margin-top': '2px',
                  width: '18px',
                  height: '18px',
                  'accent-color': '#DC2626',
                }}
              />
              <span>
                I understand that this will permanently delete all data associated with this review
                cycle, including feedback from others, and this cannot be recovered.
              </span>
            </label>

            {/* Buttons */}
            <div style={{ display: 'flex', gap: '12px' }}>
              <button
                onClick={() => setDeleteModalCycleId(null)}
                style={{
                  flex: 1,
                  padding: '12px',
                  background: 'transparent',
                  border: `1px solid ${theme().colors.border}`,
                  'border-radius': '8px',
                  color: theme().colors.text,
                  cursor: 'pointer',
                  'font-family': "'Space Grotesk', system-ui, sans-serif",
                  'font-size': '14px',
                  'font-weight': '500',
                }}
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  if (canDelete()) {
                    props.onDeleteCycle(deleteModalCycleId()!);
                    setDeleteModalCycleId(null);
                  }
                }}
                disabled={!canDelete()}
                style={{
                  flex: 1,
                  padding: '12px',
                  background: canDelete() ? '#DC2626' : theme().colors.border,
                  border: 'none',
                  'border-radius': '8px',
                  color: canDelete() ? '#FFF' : theme().colors.textMuted,
                  cursor: canDelete() ? 'pointer' : 'not-allowed',
                  'font-family': "'Space Grotesk', system-ui, sans-serif",
                  'font-size': '14px',
                  'font-weight': '600',
                }}
              >
                Delete Permanently
              </button>
            </div>
          </div>
        </div>
      </Show>
    </div>
  );
};

// ============================================================================
// SELF REVIEW SECTION
// ============================================================================

const SelfReviewSection: Component<{
  cycleId: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  theme: () => any;
}> = (props) => {
  const theme = () => props.theme();

  const cycle = createMemo(() =>
    prosperStore.state.reviewCycles.find((c) => c.id === props.cycleId)
  );

  const existingReview = createMemo(() =>
    prosperStore.state.selfReviews.find((r) => r.reviewCycleId === props.cycleId)
  );

  // Form state
  const [technicalSkills, setTechnicalSkills] = createSignal(3);
  createEffect(() => setTechnicalSkills(existingReview()?.ratings.technicalSkills || 3));
  const [communication, setCommunication] = createSignal(3);
  createEffect(() => setCommunication(existingReview()?.ratings.communication || 3));
  const [leadership, setLeadership] = createSignal(3);
  createEffect(() => setLeadership(existingReview()?.ratings.leadership || 3));
  const [problemSolving, setProblemSolving] = createSignal(3);
  createEffect(() => setProblemSolving(existingReview()?.ratings.problemSolving || 3));
  const [collaboration, setCollaboration] = createSignal(3);
  createEffect(() => setCollaboration(existingReview()?.ratings.collaboration || 3));
  const [initiative, setInitiative] = createSignal(3);
  createEffect(() => setInitiative(existingReview()?.ratings.initiative || 3));

  const [accomplishments, setAccomplishments] = createSignal('');
  createEffect(() => setAccomplishments(existingReview()?.accomplishments || ''));
  const [challenges, setChallenges] = createSignal('');
  createEffect(() => setChallenges(existingReview()?.challenges || ''));
  const [goalsForNext, setGoalsForNext] = createSignal('');
  createEffect(() => setGoalsForNext(existingReview()?.goalsForNext || ''));
  const [areasForGrowth, setAreasForGrowth] = createSignal('');
  createEffect(() => setAreasForGrowth(existingReview()?.areasForGrowth || ''));

  const [saveStatus, setSaveStatus] = createSignal<'idle' | 'saving' | 'saved'>('idle');
  const [isEditing, setIsEditing] = createSignal(false);

  const isLocked = createMemo(() => existingReview()?.completedAt !== undefined && !isEditing());

  const completedFields = createMemo(() => {
    let count = 0;
    if (accomplishments().trim()) count++;
    if (challenges().trim()) count++;
    if (goalsForNext().trim()) count++;
    if (areasForGrowth().trim()) count++;
    return count;
  });

  const progressPercent = createMemo(() => (completedFields() / 4) * 100);

  const inputStyle = (disabled = false) => ({
    width: '100%',
    padding: '10px 12px',
    background: disabled ? theme().colors.border : theme().colors.background,
    border: `1px solid ${theme().colors.border}`,
    'border-radius': '8px',
    color: disabled ? theme().colors.textMuted : theme().colors.text,
    'font-family': "'Space Grotesk', system-ui, sans-serif",
    'font-size': '14px',
    resize: 'vertical' as const,
    cursor: disabled ? 'not-allowed' : 'text',
    opacity: disabled ? 0.6 : 1,
  });

  const handleSave = (complete: boolean = false) => {
    setSaveStatus('saving');

    const reviewData = {
      reviewCycleId: props.cycleId,
      periodStart: cycle()?.periodStart || new Date(),
      periodEnd: cycle()?.periodEnd || new Date(),
      company: cycle()?.company || '',
      title: cycle()?.title || '',
      employerId: cycle()?.employerId,
      responses: {},
      ratings: {
        technicalSkills: technicalSkills(),
        communication: communication(),
        leadership: leadership(),
        problemSolving: problemSolving(),
        collaboration: collaboration(),
        initiative: initiative(),
      },
      accomplishments: accomplishments(),
      challenges: challenges(),
      goalsForNext: goalsForNext(),
      areasForGrowth: areasForGrowth(),
      isDraft: !complete,
      completedAt: complete ? new Date() : undefined,
    };

    if (existingReview()) {
      prosperStore.updateSelfReview(existingReview()!.id, reviewData);
      if (complete) {
        prosperStore.completeSelfReview(existingReview()!.id);
      }
    } else {
      prosperStore.addSelfReview(reviewData);
    }

    // Update cycle status
    if (complete) {
      prosperStore.updateReviewCycle(props.cycleId, { status: 'collecting-feedback' });
      setIsEditing(false); // Lock the form after completing
    } else if (cycle()?.status === 'draft') {
      prosperStore.updateReviewCycle(props.cycleId, { status: 'in-progress' });
    }

    setSaveStatus('saved');
    setTimeout(() => setSaveStatus('idle'), 3000);
  };

  const RatingRow: Component<{
    label: string;
    value: number;
    onChange: (v: number) => void;
    disabled?: boolean;
  }> = (rowProps) => (
    <div
      style={{
        display: 'flex',
        'justify-content': 'space-between',
        'align-items': 'center',
        padding: '12px 0',
        'border-bottom': `1px solid ${theme().colors.border}`,
        opacity: rowProps.disabled ? 0.6 : 1,
      }}
    >
      <span style={{ 'font-size': '14px', color: theme().colors.text }}>{rowProps.label}</span>
      <RatingStars
        value={rowProps.value}
        onChange={rowProps.disabled ? () => {} : rowProps.onChange}
        theme={theme}
      />
    </div>
  );

  const LockIcon: Component<{ size?: number }> = (props) => (
    <svg
      width={props.size || 16}
      height={props.size || 16}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
    >
      <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
      <path d="M7 11V7a5 5 0 0 1 10 0v4" />
    </svg>
  );

  return (
    <div
      data-onboarding-id="tenure-reviews-self-review"
      style={{
        background: theme().colors.surface,
        padding: '24px',
        'border-radius': '16px',
        border: `1px solid ${theme().colors.border}`,
      }}
    >
      <div
        style={{
          display: 'flex',
          'justify-content': 'space-between',
          'align-items': 'center',
          'margin-bottom': '24px',
        }}
      >
        <div style={{ display: 'flex', 'align-items': 'center', gap: '12px' }}>
          <div>
            <h3
              style={{
                'font-family': "'Playfair Display', Georgia, serif",
                'font-size': '20px',
                color: theme().colors.text,
                margin: '0 0 4px 0',
              }}
            >
              Self-Assessment
            </h3>
            <p style={{ 'font-size': '14px', color: theme().colors.textMuted, margin: 0 }}>
              Complete {completedFields()} of 4 sections ({Math.round(progressPercent())}%)
            </p>
          </div>
          <Show when={isLocked()}>
            <div
              style={{
                display: 'flex',
                'align-items': 'center',
                gap: '6px',
                padding: '6px 12px',
                'border-radius': '6px',
                background: `${theme().colors.secondary}20`,
                color: theme().colors.secondary,
                'font-size': '12px',
                'font-weight': '600',
              }}
            >
              <LockIcon size={14} />
              <span>Completed</span>
            </div>
          </Show>
        </div>

        {/* Progress Indicator */}
        <div style={{ 'text-align': 'right' }}>
          <div
            style={{ 'font-size': '14px', color: theme().colors.textMuted, 'margin-bottom': '4px' }}
          >
            {completedFields()} / 4 sections complete
          </div>
          <div
            style={{
              width: '120px',
              height: '6px',
              background: theme().colors.background,
              'border-radius': '3px',
              overflow: 'hidden',
            }}
          >
            <div
              style={{
                width: `${progressPercent()}%`,
                height: '100%',
                background: theme().colors.secondary,
                transition: 'width 0.3s',
              }}
            />
          </div>
        </div>
      </div>

      {/* Ratings Section */}
      <div style={{ 'margin-bottom': '32px' }}>
        <h4
          style={{
            'font-size': '16px',
            'font-weight': '600',
            color: theme().colors.text,
            'margin-bottom': '16px',
          }}
        >
          Self-Ratings (1-5)
        </h4>
        <div
          style={{
            background: theme().colors.background,
            padding: '0 16px',
            'border-radius': '12px',
            border: `1px solid ${theme().colors.border}`,
          }}
        >
          <RatingRow
            label="Technical Skills"
            value={technicalSkills()}
            onChange={setTechnicalSkills}
            disabled={isLocked()}
          />
          <RatingRow
            label="Communication"
            value={communication()}
            onChange={setCommunication}
            disabled={isLocked()}
          />
          <RatingRow
            label="Leadership"
            value={leadership()}
            onChange={setLeadership}
            disabled={isLocked()}
          />
          <RatingRow
            label="Problem Solving"
            value={problemSolving()}
            onChange={setProblemSolving}
            disabled={isLocked()}
          />
          <RatingRow
            label="Collaboration"
            value={collaboration()}
            onChange={setCollaboration}
            disabled={isLocked()}
          />
          <div
            style={{
              display: 'flex',
              'justify-content': 'space-between',
              'align-items': 'center',
              padding: '12px 0',
              opacity: isLocked() ? 0.6 : 1,
            }}
          >
            <span style={{ 'font-size': '14px', color: theme().colors.text }}>Initiative</span>
            <RatingStars
              value={initiative()}
              onChange={isLocked() ? () => {} : setInitiative}
              theme={theme}
            />
          </div>
        </div>
      </div>

      {/* Text Responses */}
      <div style={{ display: 'flex', 'flex-direction': 'column', gap: '20px' }}>
        <div>
          <label
            style={{
              display: 'block',
              'font-size': '14px',
              'font-weight': '500',
              color: theme().colors.text,
              'margin-bottom': '6px',
            }}
          >
            Key Accomplishments
          </label>
          <textarea
            value={accomplishments()}
            onInput={(e) => setAccomplishments(e.currentTarget.value)}
            placeholder="List your major accomplishments during this review period..."
            rows={4}
            disabled={isLocked()}
            style={inputStyle(isLocked())}
          />
        </div>

        <div>
          <label
            style={{
              display: 'block',
              'font-size': '14px',
              'font-weight': '500',
              color: theme().colors.text,
              'margin-bottom': '6px',
            }}
          >
            Challenges Faced
          </label>
          <textarea
            value={challenges()}
            onInput={(e) => setChallenges(e.currentTarget.value)}
            placeholder="Describe challenges you encountered and how you addressed them..."
            rows={4}
            disabled={isLocked()}
            style={inputStyle(isLocked())}
          />
        </div>

        <div>
          <label
            style={{
              display: 'block',
              'font-size': '14px',
              'font-weight': '500',
              color: theme().colors.text,
              'margin-bottom': '6px',
            }}
          >
            Goals for Next Period
          </label>
          <textarea
            value={goalsForNext()}
            onInput={(e) => setGoalsForNext(e.currentTarget.value)}
            placeholder="What do you want to achieve in the next review period?"
            rows={4}
            disabled={isLocked()}
            style={inputStyle(isLocked())}
          />
        </div>

        <div>
          <label
            style={{
              display: 'block',
              'font-size': '14px',
              'font-weight': '500',
              color: theme().colors.text,
              'margin-bottom': '6px',
            }}
          >
            Areas for Growth
          </label>
          <textarea
            value={areasForGrowth()}
            onInput={(e) => setAreasForGrowth(e.currentTarget.value)}
            placeholder="What skills or areas would you like to develop?"
            rows={4}
            disabled={isLocked()}
            style={inputStyle(isLocked())}
          />
        </div>
      </div>

      {/* Action Buttons */}
      <div
        style={{
          display: 'flex',
          gap: '12px',
          'justify-content': 'flex-end',
          'margin-top': '24px',
        }}
      >
        <Show
          when={!isLocked()}
          fallback={
            <button
              onClick={() => setIsEditing(true)}
              style={{
                background: 'transparent',
                color: theme().colors.secondary,
                border: `1px solid ${theme().colors.secondary}`,
                padding: '10px 20px',
                'border-radius': '8px',
                cursor: 'pointer',
                'font-family': "'Space Grotesk', system-ui, sans-serif",
                'font-weight': '600',
                'font-size': '14px',
                display: 'flex',
                'align-items': 'center',
                gap: '6px',
              }}
            >
              <svg
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                stroke-linecap="round"
                stroke-linejoin="round"
              >
                <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
                <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
              </svg>
              <span>Edit Review</span>
            </button>
          }
        >
          <button
            onClick={() => handleSave(false)}
            disabled={saveStatus() === 'saving'}
            style={{
              background: 'transparent',
              color: theme().colors.textMuted,
              border: `1px solid ${theme().colors.border}`,
              padding: '10px 20px',
              'border-radius': '8px',
              cursor: saveStatus() === 'saving' ? 'not-allowed' : 'pointer',
              'font-family': "'Space Grotesk', system-ui, sans-serif",
              'font-size': '14px',
            }}
          >
            {saveStatus() === 'saving'
              ? 'Saving...'
              : saveStatus() === 'saved'
                ? 'Saved!'
                : 'Save Draft'}
          </button>
          <button
            onClick={() => handleSave(true)}
            disabled={saveStatus() === 'saving'}
            style={{
              background:
                saveStatus() === 'saving' ? theme().colors.border : theme().colors.secondary,
              color: '#FFF',
              border: 'none',
              padding: '10px 20px',
              'border-radius': '8px',
              cursor: saveStatus() === 'saving' ? 'not-allowed' : 'pointer',
              'font-family': "'Space Grotesk', system-ui, sans-serif",
              'font-weight': '600',
              'font-size': '14px',
              display: 'flex',
              'align-items': 'center',
              gap: '6px',
            }}
          >
            {saveStatus() === 'saving'
              ? 'Saving...'
              : saveStatus() === 'saved'
                ? 'Saved!'
                : 'Complete Self-Review'}
          </button>
        </Show>
      </div>
    </div>
  );
};

// ============================================================================
// FEEDBACK COLLECTION SECTION
// ============================================================================

const FeedbackCollectionSection: Component<{
  cycleId: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  theme: () => any;
}> = (props) => {
  const theme = () => props.theme();
  const [copiedLink, setCopiedLink] = createSignal<string | null>(null);
  const [selectedSource, setSelectedSource] = createSignal<FeedbackSource>('peer');
  const [recipientEmail, setRecipientEmail] = createSignal('');
  const [recipientName, setRecipientName] = createSignal('');
  const [isLoading, setIsLoading] = createSignal(false);
  const [error, setError] = createSignal('');
  const [showPaywall, setShowPaywall] = createSignal(false);
  const [feedbackRequests, setFeedbackRequests] = createSignal<FeedbackRequest[]>([]);
  const [isLoadingRequests, setIsLoadingRequests] = createSignal(false);
  const [resendingId, setResendingId] = createSignal<string | null>(null);
  const [clientSearchQuery, setClientSearchQuery] = createSignal('');
  const [showClientOptions, setShowClientOptions] = createSignal(false);

  const cycle = createMemo(() =>
    prosperStore.state.reviewCycles.find((c) => c.id === props.cycleId)
  );

  const companiesFromHistory = createMemo(() => {
    const companies = new Set<string>();

    // Add current company from employment state
    if (prosperStore.state.employmentState?.currentCompany) {
      companies.add(prosperStore.state.employmentState.currentCompany);
    }

    // Add companies from salary history (yearlyEntries)
    if (prosperStore.state.salaryHistory?.yearlyEntries) {
      prosperStore.state.salaryHistory.yearlyEntries.forEach((entry) => {
        if (entry.company) {
          companies.add(entry.company);
        }
      });
    }

    // Add companies from review cycles
    prosperStore.state.reviewCycles.forEach((cycle) => {
      if (cycle.company) {
        companies.add(cycle.company);
      }
    });

    return Array.from(companies).sort();
  });

  const filteredCompanies = createMemo(() => {
    const query = clientSearchQuery().toLowerCase().trim();
    if (!query) return companiesFromHistory();
    return companiesFromHistory().filter((company) => company.toLowerCase().includes(query));
  });

  const showAddOption = createMemo(() => {
    const query = clientSearchQuery().trim();
    if (!query) return false;
    // Show "Add" option if query doesn't exactly match any existing company
    return !companiesFromHistory().some((company) => company.toLowerCase() === query.toLowerCase());
  });

  const requestsThisYear = createMemo(() => {
    const currentYear = new Date().getFullYear();
    return prosperStore.state.reviewCycles.reduce((count, cycle) => {
      const cycleYear =
        cycle.createdAt instanceof Date
          ? cycle.createdAt.getFullYear()
          : new Date(cycle.createdAt).getFullYear();

      if (cycleYear === currentYear) {
        return count + cycle.feedbackRequestsSent;
      }
      return count;
    }, 0);
  });

  const FREE_REQUEST_LIMIT = 5;
  const isPremium = createMemo(() => canUseFeedbackRequest().allowed);
  const isAtLimit = createMemo(() => !isPremium() && requestsThisYear() >= FREE_REQUEST_LIMIT);
  const remainingRequests = createMemo(() =>
    isPremium() ? Infinity : Math.max(0, FREE_REQUEST_LIMIT - requestsThisYear())
  );

  // Load feedback requests from server
  const loadFeedbackRequests = async () => {
    setIsLoadingRequests(true);
    try {
      const token = localStorage.getItem('taco_session_token');
      if (!token) return;

      const response = await fetch(`/api/feedback/requests/${props.cycleId}`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (response.ok) {
        const data = await response.json();
        setFeedbackRequests(data.requests || []);
      }
    } catch (err) {
      feedbackLog.error('Failed to load feedback requests', err);
    } finally {
      setIsLoadingRequests(false);
    }
  };

  // Load on mount
  createEffect(() => {
    void props.cycleId;
    loadFeedbackRequests();
  });

  // Reset client search when source changes
  createEffect(() => {
    const source = selectedSource();
    if (source !== 'client') {
      setClientSearchQuery('');
    }
  });

  const handleRequestFeedback = async () => {
    // Check if user is logged in
    const token = localStorage.getItem('taco_session_token');
    if (!token) {
      setError('Please sign in to request feedback');
      return;
    }

    // Check if non-premium user has hit 5/year limit
    if (isAtLimit()) {
      setShowPaywall(true);
      setError('');
      return;
    }

    const currentCycle = cycle();
    if (!currentCycle) return;

    setIsLoading(true);
    setError('');

    try {
      const response = await fetch('/api/feedback/request', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          reviewCycleId: props.cycleId,
          source: selectedSource(),
          recipientEmail: recipientEmail() || undefined,
          recipientName: recipientName() || undefined,
          cycleName: currentCycle.name,
          periodStart:
            currentCycle.periodStart instanceof Date
              ? currentCycle.periodStart.toISOString().split('T')[0]
              : String(currentCycle.periodStart),
          periodEnd:
            currentCycle.periodEnd instanceof Date
              ? currentCycle.periodEnd.toISOString().split('T')[0]
              : String(currentCycle.periodEnd),
          questions: currentCycle.questions,
          requestorName: prosperStore.state.employmentState.currentCompany
            ? `${prosperStore.state.employmentState.currentTitle || 'Employee'}`
            : undefined,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        if (response.status === 403) {
          setShowPaywall(true);
          setIsLoading(false);
          return;
        }
        setError(data.error || 'Failed to create feedback request');
        setIsLoading(false);
        return;
      }

      // Copy link to clipboard
      navigator.clipboard.writeText(data.feedbackUrl);
      setCopiedLink(data.feedbackUrl);
      setTimeout(() => setCopiedLink(null), 5000);

      // Update local cycle counters
      prosperStore.updateReviewCycle(props.cycleId, {
        feedbackRequestsSent: (currentCycle.feedbackRequestsSent || 0) + 1,
      });

      // Reset form
      setRecipientEmail('');
      setRecipientName('');

      // Reload requests
      await loadFeedbackRequests();
    } catch (err) {
      feedbackLog.error('Failed to request feedback', err);
      setError('Network error. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleResend = async (requestId: string) => {
    setResendingId(requestId);
    try {
      const token = localStorage.getItem('taco_session_token');
      if (!token) return;

      const response = await fetch(`/api/feedback/${requestId}/resend`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
      });

      const data = await response.json();

      if (response.ok) {
        navigator.clipboard.writeText(data.feedbackUrl);
        setCopiedLink(data.feedbackUrl);
        setTimeout(() => setCopiedLink(null), 3000);
        await loadFeedbackRequests();
      } else {
        setError(data.error || 'Failed to resend');
      }
    } catch (err) {
      feedbackLog.error('Failed to resend feedback request', err);
      setError('Network error');
    } finally {
      setResendingId(null);
    }
  };

  const copyLink = (linkToken: string) => {
    const link = `${window.location.origin}/feedback/${linkToken}`;
    navigator.clipboard.writeText(link);
    setCopiedLink(link);
    setTimeout(() => setCopiedLink(null), 3000);
  };

  const getSourceLabel = (source: string): string => {
    switch (source) {
      case 'manager':
        return 'Manager';
      case 'peer':
        return 'Peer';
      case 'client':
        return 'Client';
      case 'direct-report':
        return 'Direct Report';
      case 'other':
        return 'Other';
      default:
        return source;
    }
  };

  const getStatusBadge = (status: string) => {
    const configs: Record<string, { bg: string; color: string; label: string }> = {
      pending: { bg: '#F59E0B20', color: '#F59E0B', label: 'Pending' },
      sent: { bg: '#3B82F620', color: '#3B82F6', label: 'Sent' },
      viewed: { bg: '#8B5CF620', color: '#8B5CF6', label: 'Viewed' },
      submitted: { bg: '#10B98120', color: '#10B981', label: 'Submitted' },
      expired: { bg: '#EF444420', color: '#EF4444', label: 'Expired' },
    };
    const cfg = configs[status] || configs.pending;
    return (
      <span
        style={{
          display: 'inline-block',
          padding: '2px 8px',
          'border-radius': '4px',
          background: cfg.bg,
          color: cfg.color,
          'font-size': '11px',
          'font-weight': '600',
          'text-transform': 'uppercase',
          'letter-spacing': '0.5px',
        }}
      >
        {cfg.label}
      </span>
    );
  };

  return (
    <div
      data-onboarding-id="tenure-reviews-feedback"
      style={{
        background: theme().colors.surface,
        padding: '24px',
        'border-radius': '16px',
        border: `1px solid ${theme().colors.border}`,
      }}
    >
      <h3
        style={{
          'font-family': "'Playfair Display', Georgia, serif",
          'font-size': '20px',
          color: theme().colors.text,
          'margin-bottom': '24px',
        }}
      >
        Feedback Collection
      </h3>

      {/* Request Feedback Form */}
      <div
        style={{
          background: theme().colors.background,
          padding: '20px',
          'border-radius': '12px',
          'margin-bottom': '24px',
        }}
      >
        <h4
          style={{
            'font-size': '16px',
            'font-weight': '600',
            color: theme().colors.text,
            'margin-bottom': '4px',
          }}
        >
          Request Feedback
        </h4>
        <p style={{ 'font-size': '13px', color: theme().colors.textMuted, margin: '0 0 16px' }}>
          Send a secure feedback form to a manager, peer, client, or direct report. They will
          receive a 6-digit access code.
        </p>

        <Show when={!isPremium()}>
          <div
            style={{
              display: 'flex',
              'align-items': 'center',
              'justify-content': 'space-between',
              padding: '10px 12px',
              'border-radius': '8px',
              background: isAtLimit() ? '#FEF2F2' : `${theme().colors.secondary}10`,
              border: `1px solid ${isAtLimit() ? '#FCA5A5' : theme().colors.secondary}40`,
              'margin-bottom': '16px',
            }}
          >
            <span
              style={{
                'font-size': '13px',
                color: isAtLimit() ? '#DC2626' : theme().colors.text,
                'font-weight': '500',
              }}
            >
              {isAtLimit()
                ? 'Free request limit reached'
                : `${remainingRequests()} of ${FREE_REQUEST_LIMIT} free requests remaining this year`}
            </span>
            <Show when={isAtLimit()}>
              <button
                onClick={() => setShowPaywall(true)}
                style={{
                  background: theme().colors.secondary,
                  color: '#FFF',
                  border: 'none',
                  padding: '6px 12px',
                  'border-radius': '6px',
                  'font-size': '12px',
                  'font-weight': '600',
                  cursor: 'pointer',
                }}
              >
                Upgrade
              </button>
            </Show>
          </div>
        </Show>

        <div style={{ display: 'flex', 'flex-direction': 'column', gap: '12px' }}>
          {/* Row 1: Source + Recipient Name */}
          <div style={{ display: 'flex', gap: '12px', 'flex-wrap': 'wrap' }}>
            <div style={{ flex: '1', 'min-width': '150px' }}>
              <label
                style={{
                  display: 'block',
                  'font-size': '13px',
                  color: theme().colors.textMuted,
                  'margin-bottom': '6px',
                }}
              >
                Source Type
              </label>
              <select
                value={selectedSource()}
                onChange={(e) => setSelectedSource(e.currentTarget.value as FeedbackSource)}
                style={{
                  width: '100%',
                  padding: '10px 12px',
                  background: theme().colors.surface,
                  border: `1px solid ${theme().colors.border}`,
                  'border-radius': '8px',
                  color: theme().colors.text,
                  'font-family': "'Space Grotesk', system-ui, sans-serif",
                  'font-size': '14px',
                }}
              >
                <option value="manager">Manager</option>
                <option value="peer">Peer</option>
                <option value="client">Client</option>
                <option value="direct-report">Direct Report</option>
                <option value="other">Other</option>
              </select>
            </div>
            <Show
              when={selectedSource() === 'client'}
              fallback={
                <div style={{ flex: '1', 'min-width': '150px' }}>
                  <label
                    style={{
                      display: 'block',
                      'font-size': '13px',
                      color: theme().colors.textMuted,
                      'margin-bottom': '6px',
                    }}
                  >
                    Recipient Name (optional)
                  </label>
                  <input
                    type="text"
                    value={recipientName()}
                    onInput={(e) => setRecipientName(e.currentTarget.value)}
                    placeholder="Jane Smith"
                    style={{
                      width: '100%',
                      padding: '10px 12px',
                      background: theme().colors.surface,
                      border: `1px solid ${theme().colors.border}`,
                      'border-radius': '8px',
                      color: theme().colors.text,
                      'font-family': "'Space Grotesk', system-ui, sans-serif",
                      'font-size': '14px',
                      'box-sizing': 'border-box',
                    }}
                  />
                </div>
              }
            >
              {/* Client Combobox (searchable dropdown with add option) */}
              <div style={{ flex: '1', 'min-width': '150px', position: 'relative' }}>
                <label
                  style={{
                    display: 'block',
                    'font-size': '13px',
                    color: theme().colors.textMuted,
                    'margin-bottom': '6px',
                  }}
                >
                  Client Name
                </label>
                <input
                  type="text"
                  value={clientSearchQuery()}
                  onInput={(e) => {
                    setClientSearchQuery(e.currentTarget.value);
                    setShowClientOptions(true);
                  }}
                  onFocus={() => setShowClientOptions(true)}
                  onBlur={() => {
                    // Delay to allow click on options
                    setTimeout(() => setShowClientOptions(false), 150);
                  }}
                  placeholder="Search or add client..."
                  style={{
                    width: '100%',
                    padding: '10px 12px',
                    background: theme().colors.surface,
                    border: `1px solid ${showClientOptions() ? theme().colors.secondary : theme().colors.border}`,
                    'border-radius': '8px',
                    color: theme().colors.text,
                    'font-family': "'Space Grotesk', system-ui, sans-serif",
                    'font-size': '14px',
                    'box-sizing': 'border-box',
                  }}
                />

                {/* Dropdown options */}
                <Show
                  when={showClientOptions() && (filteredCompanies().length > 0 || showAddOption())}
                >
                  <div
                    style={{
                      position: 'absolute',
                      top: '100%',
                      left: 0,
                      right: 0,
                      'margin-top': '4px',
                      background: theme().colors.surface,
                      border: `1px solid ${theme().colors.border}`,
                      'border-radius': '8px',
                      'box-shadow': '0 4px 12px rgba(0,0,0,0.15)',
                      'max-height': '200px',
                      'overflow-y': 'auto',
                      'z-index': 50,
                    }}
                  >
                    {/* Existing companies */}
                    <For each={filteredCompanies()}>
                      {(company) => (
                        <button
                          type="button"
                          onClick={() => {
                            setClientSearchQuery(company);
                            setRecipientName(company);
                            setShowClientOptions(false);
                          }}
                          style={{
                            width: '100%',
                            padding: '10px 12px',
                            background: 'transparent',
                            border: 'none',
                            'text-align': 'left',
                            cursor: 'pointer',
                            'font-family': "'Space Grotesk', system-ui, sans-serif",
                            'font-size': '14px',
                            color: theme().colors.text,
                            'border-bottom': `1px solid ${theme().colors.border}`,
                          }}
                          onMouseEnter={(e) => {
                            e.currentTarget.style.background = theme().colors.background;
                          }}
                          onMouseLeave={(e) => {
                            e.currentTarget.style.background = 'transparent';
                          }}
                        >
                          {company}
                        </button>
                      )}
                    </For>

                    {/* Add new option */}
                    <Show when={showAddOption()}>
                      <button
                        type="button"
                        onClick={() => {
                          const newName = clientSearchQuery().trim();
                          setRecipientName(newName);
                          setShowClientOptions(false);
                        }}
                        style={{
                          width: '100%',
                          padding: '10px 12px',
                          background: `${theme().colors.secondary}10`,
                          border: 'none',
                          'text-align': 'left',
                          cursor: 'pointer',
                          'font-family': "'Space Grotesk', system-ui, sans-serif",
                          'font-size': '14px',
                          color: theme().colors.secondary,
                          'font-weight': '500',
                          display: 'flex',
                          'align-items': 'center',
                          gap: '6px',
                        }}
                        onMouseEnter={(e) => {
                          e.currentTarget.style.background = `${theme().colors.secondary}20`;
                        }}
                        onMouseLeave={(e) => {
                          e.currentTarget.style.background = `${theme().colors.secondary}10`;
                        }}
                      >
                        <svg
                          width="14"
                          height="14"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          stroke-width="2"
                        >
                          <line x1="12" y1="5" x2="12" y2="19" />
                          <line x1="5" y1="12" x2="19" y2="12" />
                        </svg>
                        Add "{clientSearchQuery().trim()}"
                      </button>
                    </Show>
                  </div>
                </Show>
              </div>
            </Show>
          </div>

          {/* Row 2: Email + Submit */}
          <div style={{ display: 'flex', gap: '12px', 'flex-wrap': 'wrap', 'align-items': 'end' }}>
            <div style={{ flex: '1', 'min-width': '200px' }}>
              <label
                style={{
                  display: 'block',
                  'font-size': '13px',
                  color: theme().colors.textMuted,
                  'margin-bottom': '6px',
                }}
              >
                Recipient Email (optional - sends invitation)
              </label>
              <input
                type="email"
                value={recipientEmail()}
                onInput={(e) => setRecipientEmail(e.currentTarget.value)}
                placeholder="jane@company.com"
                style={{
                  width: '100%',
                  padding: '10px 12px',
                  background: theme().colors.surface,
                  border: `1px solid ${theme().colors.border}`,
                  'border-radius': '8px',
                  color: theme().colors.text,
                  'font-family': "'Space Grotesk', system-ui, sans-serif",
                  'font-size': '14px',
                  'box-sizing': 'border-box',
                }}
              />
            </div>

            <button
              onClick={handleRequestFeedback}
              disabled={isLoading() || isAtLimit()}
              style={{
                background:
                  isLoading() || isAtLimit() ? theme().colors.border : theme().colors.secondary,
                color: isLoading() || isAtLimit() ? theme().colors.textMuted : '#FFF',
                border: 'none',
                padding: '10px 20px',
                'border-radius': '8px',
                cursor: isLoading() || isAtLimit() ? 'not-allowed' : 'pointer',
                'font-family': "'Space Grotesk', system-ui, sans-serif",
                'font-weight': '600',
                'font-size': '14px',
                display: 'flex',
                'align-items': 'center',
                gap: '8px',
                'white-space': 'nowrap',
              }}
            >
              <CopyIcon />
              {isLoading()
                ? 'Sending...'
                : recipientEmail().trim()
                  ? 'Send Request'
                  : 'Generate Link'}
            </button>
          </div>
        </div>

        {/* Success message */}
        <Show when={copiedLink()}>
          <div
            style={{
              'margin-top': '12px',
              padding: '12px',
              background: '#10B98120',
              'border-radius': '8px',
              color: '#10B981',
              'font-size': '13px',
            }}
          >
            Link copied to clipboard!{' '}
            {recipientEmail()
              ? 'Email invitation also sent.'
              : 'Share this link with your reviewer.'}
          </div>
        </Show>

        {/* Error message */}
        <Show when={error()}>
          <div
            style={{
              'margin-top': '12px',
              padding: '12px',
              background: '#EF444420',
              'border-radius': '8px',
              color: '#EF4444',
              'font-size': '13px',
            }}
          >
            {error()}
          </div>
        </Show>
      </div>

      {/* Stats */}
      <Grid columns={3} gap="sm" style={{ 'margin-bottom': '24px' }}>
        <div
          style={{
            background: theme().colors.background,
            padding: '16px',
            'border-radius': '12px',
            'text-align': 'center',
          }}
        >
          <div
            style={{ 'font-size': '28px', 'font-weight': 'bold', color: theme().colors.secondary }}
          >
            {feedbackRequests().length}
          </div>
          <div style={{ 'font-size': '13px', color: theme().colors.textMuted }}>Requests Sent</div>
        </div>
        <div
          style={{
            background: theme().colors.background,
            padding: '16px',
            'border-radius': '12px',
            'text-align': 'center',
          }}
        >
          <div style={{ 'font-size': '28px', 'font-weight': 'bold', color: '#8B5CF6' }}>
            {feedbackRequests().filter((r) => r.status === 'viewed').length}
          </div>
          <div style={{ 'font-size': '13px', color: theme().colors.textMuted }}>Viewed</div>
        </div>
        <div
          style={{
            background: theme().colors.background,
            padding: '16px',
            'border-radius': '12px',
            'text-align': 'center',
          }}
        >
          <div style={{ 'font-size': '28px', 'font-weight': 'bold', color: '#10B981' }}>
            {feedbackRequests().filter((r) => r.status === 'submitted').length}
          </div>
          <div style={{ 'font-size': '13px', color: theme().colors.textMuted }}>Responses</div>
        </div>
      </Grid>

      {/* Loading indicator */}
      <Show when={isLoadingRequests()}>
        <div
          style={{
            'text-align': 'center',
            padding: '20px',
            color: theme().colors.textMuted,
            'font-size': '14px',
          }}
        >
          Loading feedback requests...
        </div>
      </Show>

      {/* Feedback Request Cards */}
      <Show when={feedbackRequests().length > 0}>
        <h4
          style={{
            'font-size': '16px',
            'font-weight': '600',
            color: theme().colors.text,
            'margin-bottom': '12px',
          }}
        >
          Feedback Requests
        </h4>
        <div style={{ display: 'flex', 'flex-direction': 'column', gap: '12px' }}>
          <For each={feedbackRequests()}>
            {(req) => (
              <div
                style={{
                  background: theme().colors.background,
                  padding: '16px',
                  'border-radius': '12px',
                  border: `1px solid ${theme().colors.border}`,
                }}
              >
                {/* Header row */}
                <div
                  style={{
                    display: 'flex',
                    'justify-content': 'space-between',
                    'align-items': 'start',
                    'margin-bottom': '8px',
                  }}
                >
                  <div>
                    <div
                      style={{
                        display: 'flex',
                        gap: '8px',
                        'align-items': 'center',
                        'margin-bottom': '4px',
                      }}
                    >
                      <span
                        style={{
                          display: 'inline-block',
                          padding: '2px 8px',
                          'border-radius': '4px',
                          background: `${theme().colors.secondary}20`,
                          color: theme().colors.secondary,
                          'font-size': '12px',
                          'font-weight': '600',
                        }}
                      >
                        {getSourceLabel(req.source)}
                      </span>
                      {getStatusBadge(req.status)}
                    </div>
                    <p style={{ 'font-size': '14px', color: theme().colors.text, margin: 0 }}>
                      {req.recipientName || req.recipientEmail || 'Link shared (no email)'}
                    </p>
                    <p
                      style={{
                        'font-size': '12px',
                        color: theme().colors.textMuted,
                        margin: '2px 0 0',
                      }}
                    >
                      Code:{' '}
                      <strong
                        style={{
                          'font-family': "'Courier New', monospace",
                          'letter-spacing': '2px',
                        }}
                      >
                        {req.accessCode}
                      </strong>{' '}
                      &middot; Expires {new Date(req.expiresAt).toLocaleDateString()}
                    </p>
                  </div>

                  {/* Actions */}
                  <div style={{ display: 'flex', gap: '6px', 'flex-shrink': 0 }}>
                    <Show when={req.status !== 'submitted'}>
                      <button
                        onClick={() => copyLink(req.linkToken)}
                        style={{
                          background: 'transparent',
                          border: `1px solid ${theme().colors.border}`,
                          padding: '6px 10px',
                          'border-radius': '6px',
                          cursor: 'pointer',
                          color: theme().colors.textMuted,
                          display: 'flex',
                          'align-items': 'center',
                          gap: '4px',
                          'font-size': '12px',
                        }}
                      >
                        <CopyIcon />
                        Copy
                      </button>
                      <button
                        onClick={() => handleResend(req.id)}
                        disabled={resendingId() === req.id}
                        style={{
                          background: 'transparent',
                          border: `1px solid ${theme().colors.border}`,
                          padding: '6px 10px',
                          'border-radius': '6px',
                          cursor: 'pointer',
                          color: theme().colors.textMuted,
                          'font-size': '12px',
                          opacity: resendingId() === req.id ? 0.5 : 1,
                        }}
                      >
                        {resendingId() === req.id ? 'Sending...' : 'Resend'}
                      </button>
                    </Show>
                  </div>
                </div>

                {/* Submitted response preview */}
                <Show when={req.status === 'submitted' && req.response}>
                  <div
                    style={{
                      'margin-top': '12px',
                      'padding-top': '12px',
                      'border-top': `1px solid ${theme().colors.border}`,
                    }}
                  >
                    <p
                      style={{
                        'font-size': '13px',
                        color: theme().colors.textMuted,
                        margin: '0 0 4px',
                      }}
                    >
                      From:{' '}
                      <strong>
                        {req.response?.isAnonymous
                          ? 'Anonymous'
                          : req.response?.submitterName || 'Unknown'}
                      </strong>
                      {req.response?.relationship ? ` (${req.response.relationship})` : ''}
                    </p>

                    <Show when={req.response?.strengths}>
                      <div style={{ 'margin-top': '8px' }}>
                        <p
                          style={{
                            'font-size': '12px',
                            color: theme().colors.textMuted,
                            margin: '0 0 2px',
                            'font-weight': '600',
                          }}
                        >
                          Strengths:
                        </p>
                        <p style={{ 'font-size': '14px', color: theme().colors.text, margin: 0 }}>
                          {req.response!.strengths}
                        </p>
                      </div>
                    </Show>

                    <Show when={req.response?.areasForImprovement}>
                      <div style={{ 'margin-top': '8px' }}>
                        <p
                          style={{
                            'font-size': '12px',
                            color: theme().colors.textMuted,
                            margin: '0 0 2px',
                            'font-weight': '600',
                          }}
                        >
                          Areas for Improvement:
                        </p>
                        <p style={{ 'font-size': '14px', color: theme().colors.text, margin: 0 }}>
                          {req.response!.areasForImprovement}
                        </p>
                      </div>
                    </Show>

                    <Show when={req.response?.additionalComments}>
                      <div style={{ 'margin-top': '8px' }}>
                        <p
                          style={{
                            'font-size': '12px',
                            color: theme().colors.textMuted,
                            margin: '0 0 2px',
                            'font-weight': '600',
                          }}
                        >
                          Additional Comments:
                        </p>
                        <p style={{ 'font-size': '14px', color: theme().colors.text, margin: 0 }}>
                          {req.response!.additionalComments}
                        </p>
                      </div>
                    </Show>
                  </div>
                </Show>
              </div>
            )}
          </For>
        </div>
      </Show>

      {/* Paywall */}
      <Paywall
        isOpen={showPaywall()}
        onClose={() => setShowPaywall(false)}
        feature="feedback_request"
      />
    </div>
  );
};

// ============================================================================
// ACCOLADES SECTION
// ============================================================================

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const AccoladesSection: Component<{ theme: () => any }> = (props) => {
  const theme = () => props.theme();
  const [showForm, setShowForm] = createSignal(false);

  // Form state
  const [title, setTitle] = createSignal('');
  const [description, setDescription] = createSignal('');
  const [category, setCategory] = createSignal<AccoladeEntry['category']>('other');
  const [fromName, setFromName] = createSignal('');
  const [fromRelationship, setFromRelationship] = createSignal('');

  const accolades = createMemo(() =>
    [...prosperStore.state.accolades].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    )
  );

  const inputStyle = () => ({
    width: '100%',
    padding: '10px 12px',
    background: theme().colors.background,
    border: `1px solid ${theme().colors.border}`,
    'border-radius': '8px',
    color: theme().colors.text,
    'font-family': "'Space Grotesk', system-ui, sans-serif",
    'font-size': '14px',
  });

  const handleSubmit = (e: globalThis.Event) => {
    e.preventDefault();

    prosperStore.addAccolade({
      source: 'manual',
      title: title(),
      description: description(),
      category: category(),
      fromName: fromName() || undefined,
      fromRelationship: fromRelationship() || undefined,
      date: new Date(),
      company: prosperStore.state.employmentState.currentCompany || 'Current Company',
      employerId: prosperStore.state.employmentState.currentEmployerId,
      canShowPublicly: true,
      addedToResume: false,
    });

    // Reset form
    setTitle('');
    setDescription('');
    setCategory('other');
    setFromName('');
    setFromRelationship('');
    setShowForm(false);
  };

  return (
    <div data-onboarding-id="tenure-reviews-accolades">
      <div
        style={{
          display: 'flex',
          'justify-content': 'space-between',
          'align-items': 'center',
          'margin-bottom': '24px',
        }}
      >
        <div>
          <h3
            style={{
              'font-family': "'Playfair Display', Georgia, serif",
              'font-size': '20px',
              color: theme().colors.text,
              margin: '0 0 4px 0',
            }}
          >
            Accolades
          </h3>
          <p style={{ 'font-size': '14px', color: theme().colors.textMuted, margin: 0 }}>
            Showcase positive feedback and recognition
          </p>
        </div>
        <button
          onClick={() => setShowForm(true)}
          style={{
            background: theme().colors.secondary,
            color: '#FFF',
            border: 'none',
            padding: '10px 16px',
            'border-radius': '8px',
            cursor: 'pointer',
            'font-family': "'Space Grotesk', system-ui, sans-serif",
            'font-weight': '600',
            'font-size': '14px',
            display: 'flex',
            'align-items': 'center',
            gap: '8px',
          }}
        >
          <PlusIcon />
          Add Accolade
        </button>
      </div>

      {/* Add Accolade Form */}
      <Show when={showForm()}>
        <div
          style={{
            background: theme().colors.surface,
            padding: '24px',
            'border-radius': '16px',
            border: `1px solid ${theme().colors.border}`,
            'margin-bottom': '24px',
          }}
        >
          <h4
            style={{
              'font-family': "'Playfair Display', Georgia, serif",
              'font-size': '18px',
              color: theme().colors.text,
              'margin-bottom': '16px',
            }}
          >
            Add New Accolade
          </h4>

          <form
            onSubmit={handleSubmit}
            style={{ display: 'flex', 'flex-direction': 'column', gap: '16px' }}
          >
            <div>
              <label
                style={{
                  display: 'block',
                  'font-size': '14px',
                  'font-weight': '500',
                  color: theme().colors.text,
                  'margin-bottom': '6px',
                }}
              >
                Title <span style={{ color: theme().colors.accent }}>*</span>
              </label>
              <input
                type="text"
                value={title()}
                onInput={(e) => setTitle(e.currentTarget.value)}
                placeholder="e.g., Outstanding Project Delivery"
                required
                style={inputStyle()}
              />
            </div>

            <div>
              <label
                style={{
                  display: 'block',
                  'font-size': '14px',
                  'font-weight': '500',
                  color: theme().colors.text,
                  'margin-bottom': '6px',
                }}
              >
                Description <span style={{ color: theme().colors.accent }}>*</span>
              </label>
              <textarea
                value={description()}
                onInput={(e) => setDescription(e.currentTarget.value)}
                placeholder="The feedback or recognition you received..."
                required
                rows={4}
                style={{ ...inputStyle(), resize: 'vertical' }}
              />
            </div>

            <div>
              <label
                style={{
                  display: 'block',
                  'font-size': '14px',
                  'font-weight': '500',
                  color: theme().colors.text,
                  'margin-bottom': '6px',
                }}
              >
                Category
              </label>
              <select
                value={category()}
                onChange={(e) => setCategory(e.currentTarget.value as AccoladeEntry['category'])}
                style={inputStyle()}
              >
                <option value="technical">Technical</option>
                <option value="leadership">Leadership</option>
                <option value="collaboration">Collaboration</option>
                <option value="innovation">Innovation</option>
                <option value="impact">Impact</option>
                <option value="other">Other</option>
              </select>
            </div>

            <Grid columns={1} columnsMd={2} gap="md">
              <Col>
                <label
                  style={{
                    display: 'block',
                    'font-size': '14px',
                    'font-weight': '500',
                    color: theme().colors.text,
                    'margin-bottom': '6px',
                  }}
                >
                  From (Name)
                </label>
                <input
                  type="text"
                  value={fromName()}
                  onInput={(e) => setFromName(e.currentTarget.value)}
                  placeholder="e.g., John Smith"
                  style={inputStyle()}
                />
              </Col>

              <Col>
                <label
                  style={{
                    display: 'block',
                    'font-size': '14px',
                    'font-weight': '500',
                    color: theme().colors.text,
                    'margin-bottom': '6px',
                  }}
                >
                  Relationship
                </label>
                <input
                  type="text"
                  value={fromRelationship()}
                  onInput={(e) => setFromRelationship(e.currentTarget.value)}
                  placeholder="e.g., VP of Engineering"
                  style={inputStyle()}
                />
              </Col>
            </Grid>

            <div style={{ display: 'flex', gap: '12px', 'justify-content': 'flex-end' }}>
              <button
                type="button"
                onClick={() => setShowForm(false)}
                style={{
                  background: 'transparent',
                  color: theme().colors.textMuted,
                  border: `1px solid ${theme().colors.border}`,
                  padding: '10px 20px',
                  'border-radius': '8px',
                  cursor: 'pointer',
                  'font-family': "'Space Grotesk', system-ui, sans-serif",
                  'font-size': '14px',
                }}
              >
                Cancel
              </button>
              <button
                type="submit"
                style={{
                  background: theme().colors.secondary,
                  color: '#FFF',
                  border: 'none',
                  padding: '10px 20px',
                  'border-radius': '8px',
                  cursor: 'pointer',
                  'font-family': "'Space Grotesk', system-ui, sans-serif",
                  'font-weight': '600',
                  'font-size': '14px',
                }}
              >
                Save Accolade
              </button>
            </div>
          </form>
        </div>
      </Show>

      {/* Accolades List */}
      <Show
        when={accolades().length > 0}
        fallback={
          <div
            style={{
              background: theme().colors.surface,
              padding: '48px 32px',
              'border-radius': '16px',
              'text-align': 'center',
              border: `2px dashed ${theme().colors.border}`,
            }}
          >
            <div style={{ 'font-size': '48px', 'margin-bottom': '16px' }}>
              <StarIcon />
            </div>
            <h4
              style={{
                'font-family': "'Playfair Display', Georgia, serif",
                'font-size': '18px',
                color: theme().colors.text,
                'margin-bottom': '8px',
              }}
            >
              No Accolades Yet
            </h4>
            <p style={{ color: theme().colors.textMuted }}>
              Save positive feedback and recognition to showcase your achievements
            </p>
          </div>
        }
      >
        <Grid templateColumns="repeat(auto-fill, minmax(300px, 1fr))" gap="md">
          <For each={accolades()}>
            {(accolade) => (
              <div
                style={{
                  background: theme().colors.surface,
                  padding: '20px',
                  'border-radius': '12px',
                  border: `1px solid ${theme().colors.border}`,
                  'border-left': `4px solid ${getCategoryColor(accolade.category)}`,
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    'justify-content': 'space-between',
                    'align-items': 'start',
                    'margin-bottom': '12px',
                  }}
                >
                  <h4
                    style={{
                      'font-size': '16px',
                      'font-weight': '600',
                      color: theme().colors.text,
                      margin: 0,
                    }}
                  >
                    {accolade.title}
                  </h4>
                  <span
                    style={{
                      padding: '2px 8px',
                      'border-radius': '4px',
                      background: `${getCategoryColor(accolade.category)}20`,
                      color: getCategoryColor(accolade.category),
                      'font-size': '11px',
                      'font-weight': '600',
                      'text-transform': 'capitalize',
                    }}
                  >
                    {accolade.category}
                  </span>
                </div>

                <p
                  style={{
                    'font-size': '14px',
                    color: theme().colors.text,
                    margin: '0 0 12px 0',
                    'line-height': '1.5',
                  }}
                >
                  "{accolade.description}"
                </p>

                <div style={{ 'font-size': '13px', color: theme().colors.textMuted }}>
                  <Show when={accolade.fromName}>
                    <div>
                      {accolade.fromName}
                      {accolade.fromRelationship && ` - ${accolade.fromRelationship}`}
                    </div>
                  </Show>
                  <div>
                    {accolade.company} - {formatDate(accolade.date)}
                  </div>
                </div>
              </div>
            )}
          </For>
        </Grid>
      </Show>
    </div>
  );
};

// ============================================================================
// CYCLE DETAIL VIEW
// ============================================================================

const CycleDetailView: Component<{
  cycleId: string;
  onBack: () => void;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  theme: () => any;
}> = (props) => {
  const theme = () => props.theme();
  const [activeSection, setActiveSection] = createSignal<'self-review' | 'feedback' | 'snapshot'>(
    'self-review'
  );

  const cycle = createMemo(() =>
    prosperStore.state.reviewCycles.find((c) => c.id === props.cycleId)
  );

  return (
    <div>
      {/* Back button and header */}
      <div style={{ 'margin-bottom': '24px' }}>
        <button
          onClick={() => props.onBack?.()}
          style={{
            background: 'transparent',
            border: 'none',
            color: theme().colors.secondary,
            cursor: 'pointer',
            'font-family': "'Space Grotesk', system-ui, sans-serif",
            'font-size': '14px',
            padding: '0',
            'margin-bottom': '16px',
            display: 'flex',
            'align-items': 'center',
            gap: '4px',
          }}
        >
          <ArrowLeft width={16} height={16} /> Back to Review Cycles
        </button>

        <div
          style={{ display: 'flex', 'justify-content': 'space-between', 'align-items': 'start' }}
        >
          <div>
            <h2
              style={{
                'font-family': "'Playfair Display', Georgia, serif",
                'font-size': '24px',
                color: theme().colors.text,
                margin: '0 0 4px 0',
              }}
            >
              {cycle()?.name}
            </h2>
            <p style={{ 'font-size': '14px', color: theme().colors.textMuted, margin: 0 }}>
              {formatDate(cycle()?.periodStart)} - {formatDate(cycle()?.periodEnd)}
            </p>
          </div>
          <StatusBadge status={cycle()?.status || 'draft'} theme={theme} />
        </div>
      </div>

      {/* Section Tabs */}
      <div
        style={{
          display: 'flex',
          gap: '8px',
          'margin-bottom': '24px',
          'border-bottom': `1px solid ${theme().colors.border}`,
          'padding-bottom': '16px',
        }}
      >
        <button
          onClick={() => setActiveSection('self-review')}
          style={{
            background:
              activeSection() === 'self-review' ? theme().colors.secondary : 'transparent',
            color: activeSection() === 'self-review' ? '#FFF' : theme().colors.textMuted,
            border: 'none',
            padding: '10px 20px',
            'border-radius': '8px',
            cursor: 'pointer',
            'font-family': "'Space Grotesk', system-ui, sans-serif",
            'font-weight': '500',
            'font-size': '14px',
          }}
        >
          Self-Review
        </button>
        <button
          onClick={() => setActiveSection('feedback')}
          style={{
            background: activeSection() === 'feedback' ? theme().colors.secondary : 'transparent',
            color: activeSection() === 'feedback' ? '#FFF' : theme().colors.textMuted,
            border: 'none',
            padding: '10px 20px',
            'border-radius': '8px',
            cursor: 'pointer',
            'font-family': "'Space Grotesk', system-ui, sans-serif",
            'font-weight': '500',
            'font-size': '14px',
          }}
        >
          External Feedback
        </button>
        <button
          onClick={() => setActiveSection('snapshot')}
          style={{
            background: activeSection() === 'snapshot' ? theme().colors.secondary : 'transparent',
            color: activeSection() === 'snapshot' ? '#FFF' : theme().colors.textMuted,
            border: 'none',
            padding: '10px 20px',
            'border-radius': '8px',
            cursor: 'pointer',
            'font-family': "'Space Grotesk', system-ui, sans-serif",
            'font-weight': '500',
            'font-size': '14px',
          }}
        >
          360 Snapshot
        </button>
      </div>

      {/* Section Content */}
      <Show when={activeSection() === 'self-review'}>
        <SelfReviewSection cycleId={props.cycleId} theme={theme} />
      </Show>

      <Show when={activeSection() === 'feedback'}>
        <FeedbackCollectionSection cycleId={props.cycleId} theme={theme} />
      </Show>

      <Show when={activeSection() === 'snapshot'}>
        <SnapshotSection cycleId={props.cycleId} theme={theme} />
      </Show>
    </div>
  );
};

// ============================================================================
// MAIN COMPONENT
// ============================================================================

export const ReviewsView: Component<ReviewsViewProps> = (props) => {
  const theme = () => props.currentTheme();
  const [activeTab, setActiveTab] = createSignal<ActiveTab>('cycles');
  const [showCreateForm, setShowCreateForm] = createSignal(false);
  const [selectedCycleId, setSelectedCycleId] = createSignal<string | null>(null);

  const tabStyle = (tab: ActiveTab) => ({
    background: activeTab() === tab ? theme().colors.secondary : 'transparent',
    color: activeTab() === tab ? '#FFF' : theme().colors.textMuted,
    border: 'none',
    padding: '10px 20px',
    'border-radius': '8px',
    cursor: 'pointer',
    'font-family': "'Space Grotesk', system-ui, sans-serif",
    'font-weight': '500',
    'font-size': '14px',
    transition: 'all 0.2s',
  });

  return (
    <MobileLayout
      title="360 Reviews"
      theme={props.currentTheme}
      drawerProps={{
        appName: 'Prosper',
        navItems: PROSPER_NAV_ITEMS,
        currentSection: 'reviews',
        onNavigate: (section: string) => {
          props.onNavigate(
            section as 'dashboard' | 'your-worth' | 'journal' | 'reviews' | 'export'
          );
        },
        basePath: '/tenure/prosper',
        currentTenureApp: 'prosper',
        onProfileClick: props.onOpenProfile,
        onSettingsClick: props.onOpenSettings,
      }}
    >
      <PageHeader subtitle="Collect and manage feedback" theme={props.currentTheme} />

      {/* Navigation Tabs */}
      <div
        data-onboarding-id="tenure-reviews-tabs"
        style={{
          display: 'flex',
          gap: '8px',
          'margin-bottom': '32px',
          'border-bottom': `1px solid ${theme().colors.border}`,
          'padding-bottom': '16px',
        }}
      >
        <button
          onClick={() => {
            setActiveTab('cycles');
            setSelectedCycleId(null);
          }}
          style={tabStyle('cycles')}
        >
          Review Cycles
        </button>
        <button onClick={() => setActiveTab('accolades')} style={tabStyle('accolades')}>
          Accolades
        </button>
      </div>

      {/* Content */}
      <Show when={activeTab() === 'cycles'}>
        <Show
          when={selectedCycleId()}
          fallback={
            <>
              <ReviewCyclesList
                onSelectCycle={(id) => setSelectedCycleId(id)}
                onCreateNew={() => setShowCreateForm(true)}
                onDuplicateCycle={(id) => {
                  const cycle = prosperStore.state.reviewCycles.find((c) => c.id === id);
                  if (cycle) {
                    const newCycle = {
                      ...cycle,
                      id: undefined,
                      name: `${cycle.name} (Copy)`,
                      status: 'draft' as const,
                      selfReviewId: undefined,
                      externalFeedbackIds: [],
                      feedbackRequestsSent: 0,
                      feedbackReceived: 0,
                      snapshot: undefined,
                      finalizedAt: undefined,
                      completedAt: undefined,
                      createdAt: new Date(),
                      updatedAt: new Date(),
                    };
                    prosperStore.addReviewCycle(newCycle);
                  }
                }}
                onDeleteCycle={(id) => {
                  prosperStore.deleteReviewCycle(id);
                }}
                theme={theme}
              />

              {/* Create Review Cycle Modal */}
              <Show when={showCreateForm()}>
                <div
                  style={{
                    position: 'fixed',
                    top: 0,
                    left: 0,
                    right: 0,
                    bottom: 0,
                    background: 'rgba(0,0,0,0.7)',
                    'z-index': 100,
                    display: 'flex',
                    'align-items': 'center',
                    'justify-content': 'center',
                    padding: '24px',
                  }}
                  onClick={() => setShowCreateForm(false)}
                >
                  <div
                    onClick={(e) => e.stopPropagation()}
                    style={{
                      background: theme().colors.surface,
                      padding: '24px',
                      'border-radius': '16px',
                      border: `1px solid ${theme().colors.border}`,
                      'max-width': '500px',
                      width: '100%',
                    }}
                  >
                    <h3
                      style={{
                        'font-family': "'Playfair Display', Georgia, serif",
                        'font-size': '20px',
                        color: theme().colors.text,
                        'margin-bottom': '20px',
                      }}
                    >
                      Create New Review Cycle
                    </h3>
                    <CreateReviewCycleForm onClose={() => setShowCreateForm(false)} theme={theme} />
                  </div>
                </div>
              </Show>
            </>
          }
        >
          <CycleDetailView
            cycleId={selectedCycleId()!}
            onBack={() => setSelectedCycleId(null)}
            theme={theme}
          />
        </Show>
      </Show>

      <Show when={activeTab() === 'accolades'}>
        <AccoladesSection theme={theme} />
      </Show>
    </MobileLayout>
  );
};

export default ReviewsView;
